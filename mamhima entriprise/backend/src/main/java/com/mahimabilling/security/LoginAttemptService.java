package com.mahimabilling.security;

import java.time.Duration;
import java.time.Instant;
import java.util.Iterator;
import java.util.Locale;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

/** In-memory brute-force protection: locks a username after repeated failures. */
@Component
public class LoginAttemptService {
    private static final int MAX_TRACKED = 10_000;

    private record Attempt(int failures, Instant lockedUntil) {}

    private final Map<String, Attempt> attempts = new ConcurrentHashMap<>();
    private final int maxFailures;
    private final Duration lockDuration;

    public LoginAttemptService(@Value("${app.login-max-failures:5}") int maxFailures,
                               @Value("${app.login-lock-minutes:15}") long lockMinutes) {
        this.maxFailures = maxFailures;
        this.lockDuration = Duration.ofMinutes(lockMinutes);
    }

    public boolean isLocked(String username) {
        Attempt a = attempts.get(key(username));
        return a != null && a.lockedUntil() != null && a.lockedUntil().isAfter(Instant.now());
    }

    public void recordFailure(String username) {
        if (attempts.size() >= MAX_TRACKED) purgeExpired();
        attempts.compute(key(username), (k, old) -> {
            boolean expired = old != null && old.lockedUntil() != null && !old.lockedUntil().isAfter(Instant.now());
            int failures = old == null || expired ? 1 : old.failures() + 1;
            return new Attempt(failures, failures >= maxFailures ? Instant.now().plus(lockDuration) : null);
        });
    }

    public void recordSuccess(String username) { attempts.remove(key(username)); }

    private void purgeExpired() {
        Instant now = Instant.now();
        for (Iterator<Map.Entry<String, Attempt>> it = attempts.entrySet().iterator(); it.hasNext(); ) {
            Attempt a = it.next().getValue();
            if (a.lockedUntil() == null || !a.lockedUntil().isAfter(now)) it.remove();
        }
    }

    private static String key(String username) { return username == null ? "" : username.trim().toLowerCase(Locale.ROOT); }
}
