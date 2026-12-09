package com.mahimabilling.invoice;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Entity
@Table(name = "payments", indexes = @Index(name = "idx_payment_date", columnList = "payment_date"))
@Getter @Setter @NoArgsConstructor
public class Payment {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @ManyToOne(optional = false, fetch = FetchType.LAZY) @JoinColumn(name = "invoice_id")
    private Invoice invoice;
    @Column(name = "payment_date", nullable = false) private LocalDate paymentDate;
    @Column(nullable = false, precision = 19, scale = 2) private BigDecimal amount;
    /** Invoice balance immediately after this payment, in payment order. */
    @Column(nullable = false, precision = 19, scale = 2) private BigDecimal balanceAfter;
    @Enumerated(EnumType.STRING) @Column(nullable = false, length = 10) private PaymentMode mode;
    @Column(length = 50) private String utrNumber;
    @Column(length = 50) private String chequeNumber;
    @Column(length = 500) private String remarks;
    @Column(nullable = false, length = 100) private String createdBy;
    @Column(nullable = false) private Instant createdAt = Instant.now();
}
