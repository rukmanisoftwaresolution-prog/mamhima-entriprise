package com.mahimabilling.invoice;

import java.math.BigDecimal;
import java.util.List;
import java.util.Optional;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import jakarta.persistence.LockModeType;

public interface InvoiceRepository extends JpaRepository<Invoice, Long>, JpaSpecificationExecutor<Invoice> {

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select i from Invoice i where i.id = :id")
    Optional<Invoice> lockById(@Param("id") Long id);

    @Override
    @EntityGraph(attributePaths = {"company", "customer"})
    Page<Invoice> findAll(Specification<Invoice> spec, Pageable pageable);

    @EntityGraph(attributePaths = {"company", "customer"})
    @Query("select i from Invoice i where i.id = :id")
    Optional<Invoice> findDetailById(@Param("id") Long id);

    @EntityGraph(attributePaths = {"company", "customer"})
    List<Invoice> findTop5ByCustomerIdOrderByInvoiceDateDescIdDesc(Long customerId);

    boolean existsByCustomerId(Long customerId);

    @Query("select count(i) from Invoice i where i.customer.id = :cid and i.status <> com.mahimabilling.invoice.InvoiceStatus.CANCELLED")
    long countActiveByCustomer(@Param("cid") Long customerId);

    @Query("select coalesce(sum(i.grandTotal), 0) from Invoice i where i.customer.id = :cid and i.status <> com.mahimabilling.invoice.InvoiceStatus.CANCELLED")
    BigDecimal totalInvoicedByCustomer(@Param("cid") Long customerId);

    @Query("select coalesce(sum(i.amountPaid), 0) from Invoice i where i.customer.id = :cid and i.status <> com.mahimabilling.invoice.InvoiceStatus.CANCELLED")
    BigDecimal totalReceivedByCustomer(@Param("cid") Long customerId);

    /** Non-cancelled invoices in a date range with their customers, oldest first (used by dashboard and reports). */
    @EntityGraph(attributePaths = {"company", "customer"})
    @Query("select i from Invoice i where i.invoiceDate between :from and :to and i.status <> com.mahimabilling.invoice.InvoiceStatus.CANCELLED order by i.invoiceDate, i.id")
    List<Invoice> findActiveBetween(@Param("from") java.time.LocalDate from, @Param("to") java.time.LocalDate to);

    @EntityGraph(attributePaths = {"company", "customer"})
    @Query("select i from Invoice i where i.invoiceDate between :from and :to order by i.invoiceDate, i.id")
    List<Invoice> findAllBetween(@Param("from") java.time.LocalDate from, @Param("to") java.time.LocalDate to);

    @EntityGraph(attributePaths = {"company", "customer"})
    @Query("select i from Invoice i where i.status <> com.mahimabilling.invoice.InvoiceStatus.CANCELLED and i.grandTotal > i.amountPaid order by i.invoiceDate, i.id")
    List<Invoice> findOutstanding();

    @Query("select coalesce(sum(i.grandTotal), 0) from Invoice i where i.invoiceDate between :from and :to and i.status <> com.mahimabilling.invoice.InvoiceStatus.CANCELLED")
    BigDecimal sumGrandTotalBetween(@Param("from") java.time.LocalDate from, @Param("to") java.time.LocalDate to);

    @Query("select coalesce(sum(i.totalCgst + i.totalSgst + i.totalIgst), 0) from Invoice i where i.invoiceDate between :from and :to and i.status <> com.mahimabilling.invoice.InvoiceStatus.CANCELLED")
    BigDecimal sumTaxBetween(@Param("from") java.time.LocalDate from, @Param("to") java.time.LocalDate to);

    @Query("select coalesce(sum(i.grandTotal), 0) from Invoice i where i.status <> com.mahimabilling.invoice.InvoiceStatus.CANCELLED")
    BigDecimal sumGrandTotal();

    @Query("select coalesce(sum(i.amountPaid), 0) from Invoice i where i.status <> com.mahimabilling.invoice.InvoiceStatus.CANCELLED")
    BigDecimal sumAmountPaid();
}
