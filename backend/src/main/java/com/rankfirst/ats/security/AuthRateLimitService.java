package com.rankfirst.ats.security;

import com.rankfirst.ats.exception.ApiException;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;

import java.time.Instant;
import java.util.ArrayDeque;
import java.util.Deque;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

/**
 * In-memory rate limiter for high-risk authentication actions (OTP dispatch, OTP checks, failed logins).
 */
@Service
public class AuthRateLimitService {

    private static final long OTP_COOLDOWN_SECONDS = 45L;
    private static final long WINDOW_SECONDS = 900L; // 15 minutes
    private static final int MAX_OTP_PER_WINDOW = 5;
    private static final int MAX_LOGIN_FAILS_PER_WINDOW = 10;

    private final Map<String, Deque<Instant>> otpSendHistory = new ConcurrentHashMap<>();
    private final Map<String, Instant> lastOtpSentAt = new ConcurrentHashMap<>();
    private final Map<String, Deque<Instant>> loginFailures = new ConcurrentHashMap<>();

    public void checkOtpSendAllowed(String normalizedEmail) {
        Instant now = Instant.now();
        Instant lastSent = lastOtpSentAt.get(normalizedEmail);
        if (lastSent != null) {
            long elapsed = now.getEpochSecond() - lastSent.getEpochSecond();
            if (elapsed < OTP_COOLDOWN_SECONDS) {
                long wait = OTP_COOLDOWN_SECONDS - elapsed;
                throw new ApiException(
                        HttpStatus.TOO_MANY_REQUESTS,
                        "OTP_COOLDOWN_ACTIVE",
                        "Please wait " + wait + " seconds before requesting another verification code."
                );
            }
        }

        Deque<Instant> timestamps = otpSendHistory.computeIfAbsent(normalizedEmail, k -> new ArrayDeque<>());
        synchronized (timestamps) {
            pruneOld(timestamps, now, WINDOW_SECONDS);
            if (timestamps.size() >= MAX_OTP_PER_WINDOW) {
                throw new ApiException(
                        HttpStatus.TOO_MANY_REQUESTS,
                        "OTP_RATE_LIMITED",
                        "Too many verification codes requested for this email. Please wait 15 minutes and try again."
                );
            }
            timestamps.addLast(now);
        }
        lastOtpSentAt.put(normalizedEmail, now);
    }

    public void checkLoginAllowed(String normalizedEmail) {
        Deque<Instant> failures = loginFailures.get(normalizedEmail);
        if (failures == null) {
            return;
        }
        Instant now = Instant.now();
        synchronized (failures) {
            pruneOld(failures, now, WINDOW_SECONDS);
            if (failures.size() >= MAX_LOGIN_FAILS_PER_WINDOW) {
                throw new ApiException(
                        HttpStatus.TOO_MANY_REQUESTS,
                        "LOGIN_RATE_LIMITED",
                        "Too many failed sign-in attempts. Please wait 15 minutes before trying again."
                );
            }
        }
    }

    public void recordLoginFailure(String normalizedEmail) {
        Instant now = Instant.now();
        Deque<Instant> failures = loginFailures.computeIfAbsent(normalizedEmail, k -> new ArrayDeque<>());
        synchronized (failures) {
            pruneOld(failures, now, WINDOW_SECONDS);
            failures.addLast(now);
        }
    }

    public void clearLoginFailures(String normalizedEmail) {
        loginFailures.remove(normalizedEmail);
    }

    private void pruneOld(Deque<Instant> deque, Instant now, long windowSeconds) {
        Instant cutoff = now.minusSeconds(windowSeconds);
        while (!deque.isEmpty() && deque.peekFirst().isBefore(cutoff)) {
            deque.pollFirst();
        }
    }
}
