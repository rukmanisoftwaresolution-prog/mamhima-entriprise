package com.mahimabilling.customer;

import java.util.Optional;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface CustomerRepository extends JpaRepository<Customer, Long> {
    @Query("""
        select c from Customer c where lower(c.customerName) like :q escape '\\' or lower(coalesce(c.companyName, '')) like :q escape '\\'
        or lower(c.customerCode) like :q escape '\\' or lower(coalesce(c.gstNumber, '')) like :q escape '\\'
        or coalesce(c.mobileNumber, '') like :q escape '\\'
        """)
    Page<Customer> search(@Param("q") String q, Pageable pageable);

    boolean existsByCustomerCodeIgnoreCase(String code);
    Optional<Customer> findByCustomerCodeIgnoreCase(String code);
}
