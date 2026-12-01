package com.rankfirst.ats.security;

import org.springframework.stereotype.Service;

import java.time.Instant;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

@Service
public class LoginAttemptService {

    private static final int MAX_ATTEMPTS = 5;
    private static final long LOCK_DURATION_SECONDS = 15 * 60;

    private record AttemptRecord(int failures, Instant lockedUntil) {}

    private final Map<String, AttemptRecord> cache = new ConcurrentHashMap<>();

    public void checkBlocked(String key) {
        AttemptRecord rec = cache.get(key);
        if (rec != null && rec.lockedUntil() != null) {
            if (Instant.now().isBefore(rec.lockedUntil())) {
                long remainingMin = Math.max(1, (rec.lockedUntil().getEpochSecond() - Instant.now().getEpochSecond() + 59) / 60);
                throw new com.rankfirst.ats.exception.ApiException(
                        org.springframework.http.HttpStatus.TOO_MANY_REQUESTS,
                        "ACCOUNT_LOCKED",
                        "Too many failed login attempts. Please try again in " + remainingMin + " minute(s)."
                );
            } else {
                cache.remove(key);
            }
        }
    }

    public void recordFailure(String key) {
        AttemptRecord curr = cache.getOrDefault(key, new AttemptRecord(0, null));
        int next = curr.failures() + 1;
        Instant lock = next >= MAX_ATTEMPTS ? Instant.now().plusSeconds(LOCK_DURATION_SECONDS) : null;
        cache.put(key, new AttemptRecord(next, lock));
    }

    public void recordSuccess(String key) {
        cache.remove(key);
    }
}
