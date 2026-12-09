package com.mahimabilling.common;

import java.time.Instant;
import org.springframework.data.domain.Sort;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/audit-logs")
@PreAuthorize("hasRole('ADMIN')")
public class AuditController {
    private final AuditLogRepository repository;

    public AuditController(AuditLogRepository repository) { this.repository = repository; }

    public record AuditLogResponse(Long id, Instant timestamp, String username, String action, String entityType,
                                   String entityId, String details) {}

    @GetMapping
    public PageResponse<AuditLogResponse> list(@RequestParam(defaultValue = "") String q,
                                               @RequestParam(defaultValue = "0") int page,
                                               @RequestParam(defaultValue = "20") int size) {
        var result = repository.search(PageResponse.like(q),
            PageResponse.pageable(page, size, Sort.by(Sort.Direction.DESC, "timestamp").and(Sort.by(Sort.Direction.DESC, "id"))));
        return PageResponse.of(result.map(a -> new AuditLogResponse(a.getId(), a.getTimestamp(), a.getUsername(),
            a.getAction(), a.getEntityType(), a.getEntityId(), a.getDetails())));
    }
}
