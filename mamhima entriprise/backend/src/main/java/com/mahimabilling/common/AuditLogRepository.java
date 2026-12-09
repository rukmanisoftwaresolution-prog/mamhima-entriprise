package com.mahimabilling.common;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface AuditLogRepository extends JpaRepository<AuditLog, Long> {
    @Query("""
        select a from AuditLog a where lower(a.username) like :q escape '\\' or lower(a.action) like :q escape '\\'
        or lower(coalesce(a.entityType, '')) like :q escape '\\' or lower(coalesce(a.entityId, '')) like :q escape '\\'
        or lower(coalesce(a.details, '')) like :q escape '\\'
        """)
    Page<AuditLog> search(@Param("q") String q, Pageable pageable);
}
