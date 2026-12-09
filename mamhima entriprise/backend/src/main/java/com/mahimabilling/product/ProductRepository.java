package com.mahimabilling.product;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface ProductRepository extends JpaRepository<Product, Long> {
    @Query("""
        select p from Product p where lower(p.productName) like :q escape '\\' or lower(p.productCode) like :q escape '\\'
        or lower(coalesce(p.hsnSacCode, '')) like :q escape '\\'
        """)
    Page<Product> search(@Param("q") String q, Pageable pageable);

    boolean existsByProductCodeIgnoreCase(String code);
    boolean existsByProductCodeIgnoreCaseAndIdNot(String code, Long id);
}
