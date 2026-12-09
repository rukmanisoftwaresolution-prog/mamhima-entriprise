package com.mahimabilling.common;

import java.time.Instant;
import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Entity
@Table(name = "audit_logs", indexes = {
    @Index(name = "idx_audit_timestamp", columnList = "timestamp"),
    @Index(name = "idx_audit_entity", columnList = "entityType, entityId")})
@Getter @Setter @NoArgsConstructor
public class AuditLog {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @Column(nullable = false) private Instant timestamp;
    @Column(nullable = false, length = 100) private String username;
    @Column(nullable = false, length = 60) private String action;
    @Column(length = 60) private String entityType;
    @Column(length = 60) private String entityId;
    @Column(length = 1000) private String details;
}
