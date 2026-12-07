package com.rankfirst.ats.service;

import com.rankfirst.ats.dto.AuthDtos;
import com.rankfirst.ats.entity.EmailVerification;
import com.rankfirst.ats.entity.MasterProfile;
import com.rankfirst.ats.entity.User;
import com.rankfirst.ats.exception.ApiException;
import com.rankfirst.ats.repository.EmailVerificationRepository;
import com.rankfirst.ats.repository.MasterProfileRepository;
import com.rankfirst.ats.repository.UserRepository;
import com.rankfirst.ats.security.AuthRateLimitService;
import com.rankfirst.ats.security.InputSanitizer;
import com.rankfirst.ats.security.JwtService;
import com.rankfirst.ats.security.LoginAttemptService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.HttpStatus;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.security.SecureRandom;
import java.time.Instant;
import java.util.Locale;
import java.util.Set;

@Slf4j
@Service
@RequiredArgsConstructor
public class AuthService {

    private final UserRepository userRepository;
    private final MasterProfileRepository profileRepository;
    private final EmailVerificationRepository verificationRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;
    private final AuthenticationManager authenticationManager;
    private final LoginAttemptService loginAttemptService;
    private final AuthRateLimitService authRateLimitService;
    private final EmailDispatchService emailDispatchService;
    private final InputSanitizer inputSanitizer;

    private static final SecureRandom SECURE_RANDOM = new SecureRandom();
    private static final long OTP_TTL_SECONDS = 600;
    private static final Set<String> WEAK_PASSWORDS = Set.of(
            "password1!", "password@1", "qwerty@123", "admin@123", "welcome@1", "12345678@a"
    );

    @Transactional
    public AuthDtos.EmailVerificationResponse sendVerificationCode(AuthDtos.SendVerificationRequest req) {
        String email = req.getEmail().trim().toLowerCase(Locale.ROOT);
        if (!email.matches("^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\\.[A-Za-z]{2,}$")) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_EMAIL", "Please provide a valid email address with a domain.");
        }
        if (userRepository.existsByEmail(email)) {
            throw new ApiException(HttpStatus.CONFLICT, "EMAIL_EXISTS", "This email is already registered. Please sign in instead.");
        }
        if (!emailDispatchService.isConfigured()) {
            throw new ApiException(HttpStatus.SERVICE_UNAVAILABLE, "EMAIL_SERVICE_NOT_CONFIGURED",
                    "Email verification is currently unavailable: outbound email provider is not configured on this server.");
        }

        authRateLimitService.checkOtpSendAllowed(email);

        String otp = String.format("%06d", SECURE_RANDOM.nextInt(1_000_000));
        EmailVerification verification = verificationRepository.findByEmail(email)
                .orElseGet(() -> EmailVerification.builder().email(email).build());

        verification.setCodeHash(passwordEncoder.encode(otp));
        verification.setExpiresAt(Instant.now().plusSeconds(OTP_TTL_SECONDS));
        verification.setVerified(false);
        verification.setAttempts(0);
        verification.setVerifiedAt(null);
        verificationRepository.save(verification);

        emailDispatchService.sendVerificationOtp(email, otp, OTP_TTL_SECONDS / 60);

        return AuthDtos.EmailVerificationResponse.builder()
                .email(email)
                .verified(false)
                .deliveryConfigured(true)
                .message("A 6-digit verification code has been sent to " + email + ". Check your inbox or spam folder.")
                .expiresInSeconds(OTP_TTL_SECONDS)
                .build();
    }

    @Transactional
    public AuthDtos.EmailVerificationResponse verifyEmailCode(AuthDtos.VerifyEmailRequest req) {
        String email = req.getEmail().trim().toLowerCase(Locale.ROOT);
        EmailVerification verification = verificationRepository.findByEmail(email)
                .orElseThrow(() -> new ApiException(HttpStatus.BAD_REQUEST, "OTP_NOT_REQUESTED",
                        "No verification code requested for this email. Click 'Send Code' first."));

        if (verification.getExpiresAt().isBefore(Instant.now())) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "OTP_EXPIRED",
                    "Verification code expired. Please request a new 6-digit code.");
        }
        if (verification.getAttempts() >= 5) {
            throw new ApiException(HttpStatus.TOO_MANY_REQUESTS, "OTP_TOO_MANY_ATTEMPTS",
                    "Too many invalid attempts. Please request a fresh verification code.");
        }

        if (!passwordEncoder.matches(req.getCode().trim(), verification.getCodeHash())) {
            verification.setAttempts(verification.getAttempts() + 1);
            verificationRepository.save(verification);
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_OTP",
                    "Incorrect 6-digit verification code (" + (5 - verification.getAttempts()) + " attempts left).");
        }

        verification.setVerified(true);
        verification.setVerifiedAt(Instant.now());
        verificationRepository.save(verification);

        return AuthDtos.EmailVerificationResponse.builder()
                .email(email)
                .verified(true)
                .deliveryConfigured(emailDispatchService.isConfigured())
                .message("Email verified successfully! You can now complete registration.")
                .expiresInSeconds(0)
                .build();
    }

    @Transactional
    public AuthDtos.AuthResponse register(AuthDtos.RegisterRequest req) {
        String email = req.getEmail().trim().toLowerCase(Locale.ROOT);
        if (userRepository.existsByEmail(email)) {
            throw new ApiException(HttpStatus.CONFLICT, "EMAIL_EXISTS", "An account with this email already exists.");
        }

        EmailVerification verification = verificationRepository.findByEmail(email)
                .filter(EmailVerification::isVerified)
                .orElseThrow(() -> new ApiException(HttpStatus.FORBIDDEN, "EMAIL_NOT_VERIFIED",
                        "Please verify your email address with the 6-digit verification code before registering."));

        if (verification.getVerifiedAt() != null && verification.getVerifiedAt().plusSeconds(1800).isBefore(Instant.now())) {
            throw new ApiException(HttpStatus.FORBIDDEN, "VERIFICATION_EXPIRED",
                    "Email verification window expired. Please verify your email again.");
        }

        if (!req.getPassword().equals(req.getConfirmPassword())) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "PASSWORD_MISMATCH", "Password and Confirm Password do not match.");
        }
        if (WEAK_PASSWORDS.contains(req.getPassword().toLowerCase(Locale.ROOT))
                || req.getPassword().toLowerCase(Locale.ROOT).contains(email.split("@")[0])) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "WEAK_PASSWORD",
                    "Password is too predictable or contains your email handle. Choose a stronger unique password.");
        }

        String safeName = inputSanitizer.cleanText(req.getFullName());
        if (safeName.length() < 2) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_FULL_NAME", "Please enter a valid full name.");
        }

        User user = User.builder()
                .fullName(safeName)
                .email(email)
                .passwordHash(passwordEncoder.encode(req.getPassword()))
                .targetRole(req.getTargetRole() != null && !req.getTargetRole().isBlank()
                        ? inputSanitizer.cleanText(req.getTargetRole()) : "Java Full Stack Developer")
                .experienceLevel(req.getExperienceLevel() != null && !req.getExperienceLevel().isBlank()
                        ? req.getExperienceLevel().trim() : "STUDENT_FRESHER")
                .emailVerified(true)
                .tokenVersion(0)
                .build();
        user = userRepository.save(user);

        MasterProfile profile = MasterProfile.builder()
                .userId(user.getId())
                .headline(user.getTargetRole())
                .summaryText("")
                .skillsJson("[]")
                .educationJson("[]")
                .experienceJson("[]")
                .projectsJson("[]")
                .certificationsJson("[]")
                .achievementsJson("[]")
                .languagesJson("[]")
                .sectionOrderJson("[]")
                .build();
        profileRepository.save(profile);

        verificationRepository.delete(verification);
        emailDispatchService.sendWelcomeEmail(email, safeName);

        return buildAuthResponse(
                user,
                true,
                "Welcome to RankFirst ATS, " + safeName + "! Your email is verified and your AES-256 encrypted career vault is ready."
        );
    }

    public AuthDtos.AuthResponse login(AuthDtos.LoginRequest req) {
        String email = req.getEmail().trim().toLowerCase(Locale.ROOT);
        loginAttemptService.checkBlocked(email);
        try {
            authenticationManager.authenticate(new UsernamePasswordAuthenticationToken(email, req.getPassword()));
        } catch (BadCredentialsException ex) {
            loginAttemptService.recordFailure(email);
            throw ex;
        }
        loginAttemptService.recordSuccess(email);

        User user = userRepository.findByEmail(email)
                .orElseThrow(() -> new ApiException(HttpStatus.UNAUTHORIZED, "USER_NOT_FOUND", "Invalid credentials"));
        if (!user.isEmailVerified()) {
            throw new ApiException(HttpStatus.FORBIDDEN, "EMAIL_NOT_VERIFIED",
                    "Please verify your email address before signing in.");
        }
        return buildAuthResponse(user, false, null);
    }

    public AuthDtos.AuthResponse refresh(AuthDtos.RefreshTokenRequest req) {
        if (!jwtService.isValidRefreshToken(req.getRefreshToken())) {
            throw new ApiException(HttpStatus.UNAUTHORIZED, "INVALID_REFRESH_TOKEN", "Refresh token is invalid or expired.");
        }
        String email = jwtService.extractEmail(req.getRefreshToken());
        int tokenVersion = jwtService.extractTokenVersion(req.getRefreshToken());
        User user = userRepository.findByEmail(email)
                .orElseThrow(() -> new ApiException(HttpStatus.UNAUTHORIZED, "USER_NOT_FOUND", "User not found"));
        if (user.getTokenVersion() != tokenVersion) {
            throw new ApiException(HttpStatus.UNAUTHORIZED, "TOKEN_REVOKED", "Session was revoked. Please sign in again.");
        }
        return buildAuthResponse(user, false, null);
    }

    @Transactional
    public void logout(Long userId) {
        if (userId == null) return;
        userRepository.findById(userId).ifPresent(user -> {
            user.setTokenVersion(user.getTokenVersion() + 1);
            userRepository.save(user);
        });
    }

    private AuthDtos.AuthResponse buildAuthResponse(User user, boolean newRegistration, String welcomeMessage) {
        String access = jwtService.generateAccessToken(user.getId(), user.getEmail(), user.getTokenVersion());
        String refresh = jwtService.generateRefreshToken(user.getId(), user.getEmail(), user.getTokenVersion());
        return AuthDtos.AuthResponse.builder()
                .accessToken(access)
                .refreshToken(refresh)
                .tokenType("Bearer")
                .newRegistration(newRegistration)
                .welcomeMessage(welcomeMessage)
                .user(AuthDtos.UserInfo.builder()
                        .id(user.getId())
                        .fullName(user.getFullName())
                        .email(user.getEmail())
                        .targetRole(user.getTargetRole())
                        .experienceLevel(user.getExperienceLevel())
                        .emailVerified(user.isEmailVerified())
                        .build())
                .build();
    }
}
