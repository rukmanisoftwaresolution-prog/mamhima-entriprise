package com.mahimabilling.common;

import java.time.Instant;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;

@Service
public class AuditService {
    private final AuditLogRepository repository;

    public AuditService(AuditLogRepository repository) { this.repository = repository; }

    public void log(String action, String entityType, Object entityId, String details) {
        logAs(currentUsername(), action, entityType, entityId, details);
    }

    public void logAs(String username, String action, String entityType, Object entityId, String details) {
        AuditLog entry = new AuditLog();
        entry.setTimestamp(Instant.now());
        entry.setUsername(truncate(username, 100));
        entry.setAction(action);
        entry.setEntityType(entityType);
        entry.setEntityId(entityId == null ? null : String.valueOf(entityId));
        entry.setDetails(truncate(details, 1000));
        repository.save(entry);
    }

    public static String currentUsername() {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        return auth == null || auth.getName() == null ? "system" : auth.getName();
    }

    private static String truncate(String value, int max) {
        if (value == null) return null;
        // Control characters are stripped so user-supplied text cannot forge log lines.
        String clean = value.replaceAll("[\\p{Cntrl}]", " ");
        return clean.length() <= max ? clean : clean.substring(0, max);
    }
}
