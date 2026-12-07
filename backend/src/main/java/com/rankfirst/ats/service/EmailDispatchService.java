package com.rankfirst.ats.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.rankfirst.ats.exception.ApiException;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;

import javax.net.ssl.SSLSocket;
import javax.net.ssl.SSLSocketFactory;
import java.io.BufferedReader;
import java.io.BufferedWriter;
import java.io.InputStreamReader;
import java.io.OutputStreamWriter;
import java.net.InetSocketAddress;
import java.net.Socket;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.Base64;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

/**
 * Zero-dependency production email delivery service supporting Resend HTTPS API and TLS/STARTTLS SMTP.
 */
@Slf4j
@Service
public class EmailDispatchService {

    private final ObjectMapper objectMapper;
    private final HttpClient httpClient;

    @Value("${spring.mail.host:smtp.gmail.com}")
    private String smtpHost = "smtp.gmail.com";

    @Value("${spring.mail.port:587}")
    private int smtpPort = 587;

    @Value("${spring.mail.username:}")
    private String smtpUsername = "";

    @Value("${spring.mail.password:}")
    private String smtpPassword = "";

    @Value("${app.mail.resend-api-key:}")
    private String resendApiKey = "";

    @Value("${app.mail.brevo-api-key:}")
    private String brevoApiKey = "";

    @Value("${app.mail.from-address:}")
    private String configuredFromAddress = "";

    @Value("${app.mail.app-url:https://rankfirst-ats-backend-production.up.railway.app}")
    private String appUrl = "https://rankfirst-ats-backend-production.up.railway.app";

    public EmailDispatchService(ObjectMapper objectMapper) {
        this.objectMapper = objectMapper;
        this.httpClient = HttpClient.newBuilder()
                .connectTimeout(Duration.ofSeconds(10))
                .build();
    }

    public boolean isConfigured() {
        return hasBrevo() || hasResend() || hasSmtp();
    }

    private boolean hasBrevo() {
        return brevoApiKey != null && !brevoApiKey.isBlank();
    }

    private boolean hasResend() {
        return resendApiKey != null && !resendApiKey.isBlank();
    }

    private boolean hasSmtp() {
        return smtpHost != null && !smtpHost.isBlank()
                && smtpUsername != null && !smtpUsername.isBlank()
                && smtpPassword != null && !smtpPassword.isBlank();
    }

    public void sendVerificationOtp(String toEmail, String otp, long ttlMinutes) {
        if (!isConfigured()) {
            throw new ApiException(
                    HttpStatus.SERVICE_UNAVAILABLE,
                    "EMAIL_SERVICE_NOT_CONFIGURED",
                    "Real email verification is enabled, but no free mail provider key is configured. Set BREVO_API_KEY, MAIL_USERNAME + MAIL_PASSWORD, or RESEND_API_KEY."
            );
        }

        String subject = "Your RankFirst ATS Verification Code: " + otp;
        String html = buildOtpHtml(otp, ttlMinutes);
        String text = "Your RankFirst ATS email verification code is: " + otp
                + "\n\nThis code expires in " + ttlMinutes + " minutes. Never share this code with anyone.";

        deliver(toEmail, subject, html, text);
        log.info("Dispatched real verification OTP email to {}", maskEmail(toEmail));
    }

    public void sendWelcomeEmail(String toEmail, String fullName) {
        if (!isConfigured()) {
            return;
        }
        String safeName = (fullName == null || fullName.isBlank()) ? "there" : escapeHtml(fullName.trim());
        String subject = "Welcome to RankFirst ATS — Your Encrypted Career Vault Is Ready";
        String html = buildWelcomeHtml(safeName);
        String text = "Welcome to RankFirst ATS, " + safeName + "!\n\n"
                + "Your email is verified and your AES-256 encrypted career vault is ready.\n"
                + "Open RankFirst ATS: " + appUrl;

        try {
            deliver(toEmail, subject, html, text);
            log.info("Dispatched welcome email to {}", maskEmail(toEmail));
        } catch (Exception ex) {
            log.warn("Welcome email delivery failed for {} (registration still succeeded): {}", maskEmail(toEmail), ex.getMessage());
        }
    }

    private void deliver(String toEmail, String subject, String htmlBody, String textBody) {
        if (hasBrevo()) {
            deliverViaBrevo(toEmail, subject, htmlBody, textBody);
            return;
        }
        if (hasResend()) {
            deliverViaResend(toEmail, subject, htmlBody, textBody);
            return;
        }
        if (hasSmtp()) {
            deliverViaSmtp(toEmail, subject, htmlBody, textBody);
            return;
        }
        throw new ApiException(
                HttpStatus.SERVICE_UNAVAILABLE,
                "EMAIL_SERVICE_NOT_CONFIGURED",
                "No outbound email provider configured."
        );
    }

    private void deliverViaBrevo(String toEmail, String subject, String htmlBody, String textBody) {
        try {
            String fromEmail = (configuredFromAddress != null && !configuredFromAddress.isBlank())
                    ? extractBareEmail(configuredFromAddress.trim())
                    : (smtpUsername != null && !smtpUsername.isBlank() ? smtpUsername.trim() : "noreply@rankfirst-ats.app");

            Map<String, Object> payload = new LinkedHashMap<>();
            payload.put("sender", Map.of("name", "RankFirst ATS Security", "email", fromEmail));
            payload.put("to", List.of(Map.of("email", toEmail)));
            payload.put("subject", subject);
            payload.put("htmlContent", htmlBody);
            payload.put("textContent", textBody);

            String json = objectMapper.writeValueAsString(payload);
            HttpRequest request = HttpRequest.newBuilder()
                    .uri(URI.create("https://api.brevo.com/v3/smtp/email"))
                    .timeout(Duration.ofSeconds(15))
                    .header("api-key", brevoApiKey.trim())
                    .header("Content-Type", "application/json")
                    .header("Accept", "application/json")
                    .POST(HttpRequest.BodyPublishers.ofString(json, StandardCharsets.UTF_8))
                    .build();

            HttpResponse<String> response = httpClient.send(request, HttpResponse.BodyHandlers.ofString(StandardCharsets.UTF_8));
            if (response.statusCode() < 200 || response.statusCode() >= 300) {
                log.error("Brevo API error status={} body={}", response.statusCode(), response.body());
                throw new ApiException(
                        HttpStatus.BAD_GATEWAY,
                        "EMAIL_DELIVERY_FAILED",
                        "Unable to deliver verification email via Brevo right now. Please try again shortly."
                );
            }
        } catch (ApiException ex) {
            throw ex;
        } catch (Exception ex) {
            log.error("Brevo email dispatch failure", ex);
            throw new ApiException(
                    HttpStatus.BAD_GATEWAY,
                    "EMAIL_DELIVERY_FAILED",
                    "Email service failed to dispatch verification code. Please try again."
            );
        }
    }

    private void deliverViaResend(String toEmail, String subject, String htmlBody, String textBody) {
        try {
            String from = (configuredFromAddress != null && !configuredFromAddress.isBlank())
                    ? configuredFromAddress.trim()
                    : "RankFirst ATS <onboarding@resend.dev>";

            Map<String, Object> payload = new LinkedHashMap<>();
            payload.put("from", from);
            payload.put("to", List.of(toEmail));
            payload.put("subject", subject);
            payload.put("html", htmlBody);
            payload.put("text", textBody);

            String json = objectMapper.writeValueAsString(payload);
            HttpRequest request = HttpRequest.newBuilder()
                    .uri(URI.create("https://api.resend.com/emails"))
                    .timeout(Duration.ofSeconds(15))
                    .header("Authorization", "Bearer " + resendApiKey.trim())
                    .header("Content-Type", "application/json")
                    .POST(HttpRequest.BodyPublishers.ofString(json, StandardCharsets.UTF_8))
                    .build();

            HttpResponse<String> response = httpClient.send(request, HttpResponse.BodyHandlers.ofString(StandardCharsets.UTF_8));
            if (response.statusCode() < 200 || response.statusCode() >= 300) {
                log.error("Resend API error status={} body={}", response.statusCode(), response.body());
                throw new ApiException(
                        HttpStatus.BAD_GATEWAY,
                        "EMAIL_DELIVERY_FAILED",
                        "Unable to deliver verification email right now. Please try again shortly."
                );
            }
        } catch (ApiException ex) {
            throw ex;
        } catch (Exception ex) {
            log.error("Resend email dispatch failure", ex);
            throw new ApiException(
                    HttpStatus.BAD_GATEWAY,
                    "EMAIL_DELIVERY_FAILED",
                    "Email service failed to dispatch verification code. Please try again."
            );
        }
    }

    private void deliverViaSmtp(String toEmail, String subject, String htmlBody, String textBody) {
        String host = smtpHost.trim();
        int port = smtpPort > 0 ? smtpPort : 587;
        String user = smtpUsername.trim();
        String pass = smtpPassword.trim();
        String fromAddr = (configuredFromAddress != null && !configuredFromAddress.isBlank())
                ? extractBareEmail(configuredFromAddress.trim())
                : user;

        try {
            SSLSocketFactory sslFactory = (SSLSocketFactory) SSLSocketFactory.getDefault();
            Socket rawSocket = null;
            SSLSocket tlsSocket = null;
            try {
                if (port == 465) {
                    tlsSocket = (SSLSocket) sslFactory.createSocket();
                    tlsSocket.connect(new InetSocketAddress(host, port), 10000);
                    tlsSocket.setSoTimeout(10000);
                    tlsSocket.startHandshake();
                    performSmtpSession(tlsSocket, host, user, pass, fromAddr, toEmail, subject, htmlBody, textBody, false);
                } else {
                    rawSocket = new Socket();
                    rawSocket.connect(new InetSocketAddress(host, port), 10000);
                    rawSocket.setSoTimeout(10000);

                    BufferedReader reader = new BufferedReader(new InputStreamReader(rawSocket.getInputStream(), StandardCharsets.UTF_8));
                    BufferedWriter writer = new BufferedWriter(new OutputStreamWriter(rawSocket.getOutputStream(), StandardCharsets.UTF_8));

                    expectSmtpCode(reader, 220);
                    sendLine(writer, "EHLO rankfirst-ats.local");
                    expectSmtpCode(reader, 250);
                    sendLine(writer, "STARTTLS");
                    expectSmtpCode(reader, 220);

                    tlsSocket = (SSLSocket) sslFactory.createSocket(rawSocket, host, port, true);
                    tlsSocket.setSoTimeout(10000);
                    tlsSocket.startHandshake();
                    performSmtpSession(tlsSocket, host, user, pass, fromAddr, toEmail, subject, htmlBody, textBody, true);
                }
            } finally {
                if (tlsSocket != null) {
                    try { tlsSocket.close(); } catch (Exception ignored) {}
                }
                if (rawSocket != null) {
                    try { rawSocket.close(); } catch (Exception ignored) {}
                }
            }
        } catch (ApiException ex) {
            throw ex;
        } catch (Exception ex) {
            log.error("SMTP delivery failure for {}", maskEmail(toEmail), ex);
            throw new ApiException(
                    HttpStatus.BAD_GATEWAY,
                    "EMAIL_DELIVERY_FAILED",
                    "SMTP delivery failed. Verify email server credentials or recipient address."
            );
        }
    }

    private void performSmtpSession(
            SSLSocket socket,
            String host,
            String user,
            String pass,
            String fromAddr,
            String toEmail,
            String subject,
            String htmlBody,
            String textBody,
            boolean alreadyGreeted
    ) throws Exception {
        BufferedReader reader = new BufferedReader(new InputStreamReader(socket.getInputStream(), StandardCharsets.UTF_8));
        BufferedWriter writer = new BufferedWriter(new OutputStreamWriter(socket.getOutputStream(), StandardCharsets.UTF_8));

        if (!alreadyGreeted) {
            expectSmtpCode(reader, 220);
        }
        sendLine(writer, "EHLO " + host);
        expectSmtpCode(reader, 250);

        sendLine(writer, "AUTH LOGIN");
        expectSmtpCode(reader, 334);
        sendLine(writer, Base64.getEncoder().encodeToString(user.getBytes(StandardCharsets.UTF_8)));
        expectSmtpCode(reader, 334);
        sendLine(writer, Base64.getEncoder().encodeToString(pass.getBytes(StandardCharsets.UTF_8)));
        expectSmtpCode(reader, 235);

        sendLine(writer, "MAIL FROM:<" + fromAddr + ">");
        expectSmtpCode(reader, 250);
        sendLine(writer, "RCPT TO:<" + toEmail + ">");
        expectSmtpCode(reader, 250);
        sendLine(writer, "DATA");
        expectSmtpCode(reader, 354);

        String mimePayload = buildMimeMessage(fromAddr, toEmail, subject, htmlBody, textBody);
        writer.write(mimePayload);
        writer.write("\r\n.\r\n");
        writer.flush();
        expectSmtpCode(reader, 250);

        sendLine(writer, "QUIT");
    }

    private void sendLine(BufferedWriter writer, String line) throws Exception {
        writer.write(line);
        writer.write("\r\n");
        writer.flush();
    }

    private void expectSmtpCode(BufferedReader reader, int expectedCode) throws Exception {
        String prefix = String.valueOf(expectedCode);
        String line;
        while ((line = reader.readLine()) != null) {
            if (line.length() < 3) {
                throw new IllegalStateException("Malformed SMTP response: " + line);
            }
            if (!line.startsWith(prefix)) {
                throw new IllegalStateException("Unexpected SMTP response (" + expectedCode + " expected): " + line);
            }
            if (line.length() == 3 || line.charAt(3) == ' ') {
                return;
            }
        }
        throw new IllegalStateException("SMTP server closed connection unexpectedly");
    }

    private String buildMimeMessage(String fromAddr, String toEmail, String subject, String htmlBody, String textBody) {
        String boundary = "rf_" + UUID.randomUUID().toString().replace("-", "");
        String encodedSubject = "=?UTF-8?B?" + Base64.getEncoder().encodeToString(subject.getBytes(StandardCharsets.UTF_8)) + "?=";
        String textB64 = Base64.getMimeEncoder(76, "\r\n".getBytes(StandardCharsets.UTF_8))
                .encodeToString(textBody.getBytes(StandardCharsets.UTF_8));
        String htmlB64 = Base64.getMimeEncoder(76, "\r\n".getBytes(StandardCharsets.UTF_8))
                .encodeToString(htmlBody.getBytes(StandardCharsets.UTF_8));

        return "From: RankFirst ATS Security <" + fromAddr + ">\r\n"
                + "To: <" + toEmail + ">\r\n"
                + "Subject: " + encodedSubject + "\r\n"
                + "MIME-Version: 1.0\r\n"
                + "Content-Type: multipart/alternative; boundary=\"" + boundary + "\"\r\n"
                + "\r\n"
                + "--" + boundary + "\r\n"
                + "Content-Type: text/plain; charset=UTF-8\r\n"
                + "Content-Transfer-Encoding: base64\r\n"
                + "\r\n"
                + textB64 + "\r\n"
                + "--" + boundary + "\r\n"
                + "Content-Type: text/html; charset=UTF-8\r\n"
                + "Content-Transfer-Encoding: base64\r\n"
                + "\r\n"
                + htmlB64 + "\r\n"
                + "--" + boundary + "--";
    }

    private String extractBareEmail(String addr) {
        int lt = addr.indexOf('<');
        int gt = addr.indexOf('>');
        if (lt >= 0 && gt > lt) {
            return addr.substring(lt + 1, gt).trim();
        }
        return addr;
    }

    private String buildOtpHtml(String otp, long ttlMinutes) {
        return """
                <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 520px; margin: 0 auto; background: #0f172a; color: #f8fafc; border-radius: 16px; padding: 32px; border: 1px solid #1e293b;">
                  <div style="font-size: 13px; letter-spacing: 0.14em; text-transform: uppercase; color: #38bdf8; font-weight: 700;">RankFirst ATS Security</div>
                  <h2 style="margin: 10px 0 8px; font-size: 22px; color: #ffffff;">Verify Your Email Address</h2>
                  <p style="margin: 0 0 24px; color: #cbd5e1; font-size: 14px; line-height: 1.6;">
                    Use the one-time verification code below to confirm ownership of your email address and unlock your encrypted Career Vault.
                  </p>
                  <div style="background: #020617; border: 1px solid #0ea5e9; border-radius: 12px; padding: 20px; text-align: center; margin-bottom: 24px;">
                    <div style="font-size: 36px; font-weight: 800; letter-spacing: 0.28em; color: #38bdf8; font-family: ui-monospace, SFMono-Regular, monospace;">%s</div>
                  </div>
                  <p style="margin: 0 0 12px; color: #94a3b8; font-size: 13px;">
                    This code expires in <strong style="color: #e2e8f0;">%d minutes</strong>. Never share this code with anyone.
                  </p>
                  <p style="margin: 0; color: #64748b; font-size: 12px;">
                    If you did not request this code on RankFirst ATS, you can safely ignore this email.
                  </p>
                </div>
                """.formatted(escapeHtml(otp), ttlMinutes);
    }

    private String buildWelcomeHtml(String safeName) {
        String safeUrl = escapeHtml(appUrl);
        return """
                <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 560px; margin: 0 auto; background: #0f172a; color: #f8fafc; border-radius: 16px; padding: 32px; border: 1px solid #1e293b;">
                  <div style="font-size: 13px; letter-spacing: 0.14em; text-transform: uppercase; color: #34d399; font-weight: 700;">Welcome to RankFirst ATS</div>
                  <h1 style="margin: 10px 0 10px; font-size: 24px; color: #ffffff;">Welcome aboard, %s!</h1>
                  <p style="margin: 0 0 20px; color: #cbd5e1; font-size: 14px; line-height: 1.6;">
                    Your account is verified and protected with AES-256-GCM encryption at rest. Here is what you can do right away:
                  </p>
                  <ul style="margin: 0 0 24px; padding-left: 18px; color: #cbd5e1; font-size: 14px; line-height: 1.8;">
                    <li><strong>Import Any Legacy Resume PDF</strong> and rebuild it into a 100%% ATS-parseable resume in seconds.</li>
                    <li><strong>Choose from 100 Proven ATS Templates</strong> tuned across 10 single &amp; split layouts with lossless 1-page print fit.</li>
                    <li><strong>Run Real JD Match Scoring &amp; Google XYZ Bullet Diffs</strong> tailored to your target job description.</li>
                  </ul>
                  <a href="%s" style="display: inline-block; background: #0ea5e9; color: #ffffff; text-decoration: none; font-weight: 700; font-size: 14px; padding: 12px 24px; border-radius: 10px;">
                    Open My Encrypted Career Vault
                  </a>
                </div>
                """.formatted(safeName, safeUrl);
    }

    private String escapeHtml(String s) {
        return s.replace("&", "&amp;")
                .replace("<", "&lt;")
                .replace(">", "&gt;")
                .replace("\"", "&quot;")
                .replace("'", "&#39;");
    }

    private String maskEmail(String email) {
        if (email == null || !email.contains("@")) return "***";
        int at = email.indexOf('@');
        if (at <= 2) return "***" + email.substring(at);
        return email.substring(0, 2) + "***" + email.substring(at);
    }
}
