package com.mahimabilling.invoice;

import java.time.LocalDate;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface PaymentRepository extends JpaRepository<Payment, Long> {
    List<Payment> findByInvoiceIdOrderByPaymentDateAscIdAsc(Long invoiceId);

    @Query("""
        select p from Payment p join fetch p.invoice i join fetch i.customer
        where p.paymentDate between :from and :to and i.status <> com.mahimabilling.invoice.InvoiceStatus.CANCELLED
        order by p.paymentDate, p.id
        """)
    List<Payment> findRegister(@Param("from") LocalDate from, @Param("to") LocalDate to);

    @Query("select p from Payment p join fetch p.invoice i join fetch i.customer where p.id = :id")
    java.util.Optional<Payment> findDetailById(@Param("id") Long id);
}
