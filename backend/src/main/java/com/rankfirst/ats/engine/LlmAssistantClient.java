package com.rankfirst.ats.engine;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.servlet.http.HttpServletRequest;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Component;
import org.springframework.web.context.request.RequestContextHolder;
import org.springframework.web.context.request.ServletRequestAttributes;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;

@Slf4j
@Component
@RequiredArgsConstructor
public class LlmAssistantClient {

    private final ObjectMapper objectMapper;
    private final HttpClient httpClient = HttpClient.newBuilder()
            .connectTimeout(Duration.ofSeconds(5))
            .build();

    public record KeyTestResult(boolean valid, String provider, String message) {}

    public boolean isConfigured() {
        return resolveGeminiKey() != null || resolveOpenAiKey() != null;
    }

    public String getActiveProviderName() {
        String pref = resolveHeader("X-AI-Provider");
        String gemini = resolveGeminiKey();
        String openai = resolveOpenAiKey();
        if ("GEMINI".equalsIgnoreCase(pref) && gemini != null) return "GEMINI";
        if ("OPENAI".equalsIgnoreCase(pref) && openai != null) return "OPENAI";
        if (gemini != null) return "GEMINI";
        if (openai != null) return "OPENAI";
        return "DETERMINISTIC";
    }

    public Optional<String> completePrompt(String systemPrompt, String userPrompt) {
        String pref = resolveHeader("X-AI-Provider");
        String openAiKey = resolveOpenAiKey();
        String geminiKey = resolveGeminiKey();

        if ("GEMINI".equalsIgnoreCase(pref) && geminiKey != null) {
            Optional<String> res = callGemini(geminiKey, systemPrompt + "\n\n" + userPrompt);
            if (res.isPresent()) return res;
        }
        if ("OPENAI".equalsIgnoreCase(pref) && openAiKey != null) {
            Optional<String> res = callOpenAi(openAiKey, systemPrompt, userPrompt);
            if (res.isPresent()) return res;
        }

        if (geminiKey != null) {
            Optional<String> res = callGemini(geminiKey, systemPrompt + "\n\n" + userPrompt);
            if (res.isPresent()) return res;
        }
        if (openAiKey != null) {
            Optional<String> res = callOpenAi(openAiKey, systemPrompt, userPrompt);
            if (res.isPresent()) return res;
        }
        return Optional.empty();
    }

    public KeyTestResult testApiKey(String provider, String apiKey) {
        if (apiKey == null || apiKey.isBlank()) {
            return new KeyTestResult(false, provider, "API key cannot be empty.");
        }
        String cleanKey = apiKey.trim();
        String norm = provider != null ? provider.toUpperCase(Locale.ROOT) : "GEMINI";
        try {
            if ("OPENAI".equals(norm)) {
                String body = objectMapper.writeValueAsString(Map.of(
                        "model", "gpt-4o-mini",
                        "max_tokens", 10,
                        "messages", List.of(Map.of("role", "user", "content", "Reply with OK"))
                ));
                HttpRequest req = HttpRequest.newBuilder()
                        .uri(URI.create("https://api.openai.com/v1/chat/completions"))
                        .timeout(Duration.ofSeconds(10))
                        .header("Authorization", "Bearer " + cleanKey)
                        .header("Content-Type", "application/json")
                        .POST(HttpRequest.BodyPublishers.ofString(body))
                        .build();
                HttpResponse<String> resp = httpClient.send(req, HttpResponse.BodyHandlers.ofString());
                if (resp.statusCode() >= 200 && resp.statusCode() < 300) {
                    return new KeyTestResult(true, "OPENAI", "OpenAI GPT-4o-mini key verified and ready!");
                }
                return new KeyTestResult(false, "OPENAI", "OpenAI returned HTTP " + resp.statusCode() + " — check your key or quota.");
            } else {
                String body = objectMapper.writeValueAsString(Map.of(
                        "contents", List.of(Map.of("parts", List.of(Map.of("text", "Reply with OK"))))
                ));
                HttpRequest req = HttpRequest.newBuilder()
                        .uri(URI.create("https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=" + cleanKey))
                        .timeout(Duration.ofSeconds(10))
                        .header("Content-Type", "application/json")
                        .POST(HttpRequest.BodyPublishers.ofString(body))
                        .build();
                HttpResponse<String> resp = httpClient.send(req, HttpResponse.BodyHandlers.ofString());
                if (resp.statusCode() >= 200 && resp.statusCode() < 300) {
                    return new KeyTestResult(true, "GEMINI", "Google Gemini 2.0 Flash key verified and ready!");
                }
                return new KeyTestResult(false, "GEMINI", "Gemini returned HTTP " + resp.statusCode() + " — verify your API key.");
            }
        } catch (Exception e) {
            return new KeyTestResult(false, norm, "Network/connection check failed: " + e.getMessage());
        }
    }

    private Optional<String> callOpenAi(String key, String system, String user) {
        try {
            String body = objectMapper.writeValueAsString(Map.of(
                    "model", "gpt-4o-mini",
                    "temperature", 0.4,
                    "messages", List.of(
                            Map.of("role", "system", "content", system),
                            Map.of("role", "user", "content", user)
                    )
            ));
            HttpRequest req = HttpRequest.newBuilder()
                    .uri(URI.create("https://api.openai.com/v1/chat/completions"))
                    .timeout(Duration.ofSeconds(12))
                    .header("Authorization", "Bearer " + key)
                    .header("Content-Type", "application/json")
                    .POST(HttpRequest.BodyPublishers.ofString(body))
                    .build();
            HttpResponse<String> resp = httpClient.send(req, HttpResponse.BodyHandlers.ofString());
            if (resp.statusCode() >= 200 && resp.statusCode() < 300) {
                JsonNode root = objectMapper.readTree(resp.body());
                String content = root.path("choices").path(0).path("message").path("content").asText("");
                return content.isBlank() ? Optional.empty() : Optional.of(content.trim());
            }
        } catch (Exception e) {
            log.debug("OpenAI fallback to deterministic engine: {}", e.getMessage());
        }
        return Optional.empty();
    }

    private Optional<String> callGemini(String key, String prompt) {
        try {
            String body = objectMapper.writeValueAsString(Map.of(
                    "contents", List.of(Map.of("parts", List.of(Map.of("text", prompt))))
            ));
            HttpRequest req = HttpRequest.newBuilder()
                    .uri(URI.create("https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=" + key))
                    .timeout(Duration.ofSeconds(12))
                    .header("Content-Type", "application/json")
                    .POST(HttpRequest.BodyPublishers.ofString(body))
                    .build();
            HttpResponse<String> resp = httpClient.send(req, HttpResponse.BodyHandlers.ofString());
            if (resp.statusCode() >= 200 && resp.statusCode() < 300) {
                JsonNode root = objectMapper.readTree(resp.body());
                String text = root.path("candidates").path(0).path("content").path("parts").path(0).path("text").asText("");
                return text.isBlank() ? Optional.empty() : Optional.of(text.trim());
            }
        } catch (Exception e) {
            log.debug("Gemini fallback to deterministic engine: {}", e.getMessage());
        }
        return Optional.empty();
    }

    private String resolveGeminiKey() {
        String h = resolveHeader("X-Gemini-Api-Key");
        if (h != null) return h;
        return cleanEnv("GEMINI_API_KEY");
    }

    private String resolveOpenAiKey() {
        String h = resolveHeader("X-OpenAI-Api-Key");
        if (h != null) return h;
        return cleanEnv("OPENAI_API_KEY");
    }

    private String resolveHeader(String name) {
        try {
            var attrs = RequestContextHolder.getRequestAttributes();
            if (attrs instanceof ServletRequestAttributes sra) {
                HttpServletRequest req = sra.getRequest();
                String val = req.getHeader(name);
                if (val != null && !val.isBlank()) return val.trim();
            }
        } catch (Exception ignored) {
        }
        return null;
    }

    private String cleanEnv(String name) {
        String val = System.getenv(name);
        return (val != null && !val.isBlank()) ? val.trim() : null;
    }
}
