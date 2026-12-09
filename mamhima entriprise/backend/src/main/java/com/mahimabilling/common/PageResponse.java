package com.mahimabilling.common;

import java.util.List;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;

public record PageResponse<T>(List<T> content, int page, int size, long totalElements, int totalPages) {

    public static <T> PageResponse<T> of(Page<T> page) {
        return new PageResponse<>(page.getContent(), page.getNumber(), page.getSize(), page.getTotalElements(), page.getTotalPages());
    }

    public static Pageable pageable(int page, int size, Sort sort) {
        if (page < 0) throw ApiException.badRequest("page must not be negative");
        return PageRequest.of(page, Math.min(Math.max(size, 1), 100), sort);
    }

    /** Escapes LIKE wildcards so user input is matched literally. */
    public static String like(String input) {
        String s = input == null ? "" : input.trim().toLowerCase();
        if (s.length() > 100) throw ApiException.badRequest("Search text is too long");
        return "%" + s.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_") + "%";
    }
}
