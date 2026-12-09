package com.mahimabilling.invoice;

import java.math.BigDecimal;
import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Entity
@Table(name = "invoice_items")
@Getter @Setter @NoArgsConstructor
public class InvoiceItem {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @ManyToOne(optional = false, fetch = FetchType.LAZY) @JoinColumn(name = "invoice_id")
    private Invoice invoice;

    @Column(nullable = false) private int lineNo;
    @Column(nullable = false, length = 500) private String description;
    @Column(length = 8) private String hsnSac;
    @Column(nullable = false, precision = 15, scale = 3) private BigDecimal quantity;
    @Column(nullable = false, length = 20) private String unit;
    @Column(nullable = false, precision = 19, scale = 2) private BigDecimal rate;
    @Column(nullable = false, precision = 5, scale = 2) private BigDecimal discountPercent;
    @Column(nullable = false, precision = 19, scale = 2) private BigDecimal grossAmount;
    @Column(nullable = false, precision = 19, scale = 2) private BigDecimal discountAmount;
    @Column(nullable = false, precision = 19, scale = 2) private BigDecimal taxableAmount;
    @Column(nullable = false, precision = 5, scale = 2) private BigDecimal gstRate;
    @Column(nullable = false, precision = 5, scale = 2) private BigDecimal cgstRate;
    @Column(nullable = false, precision = 19, scale = 2) private BigDecimal cgstAmount;
    @Column(nullable = false, precision = 5, scale = 2) private BigDecimal sgstRate;
    @Column(nullable = false, precision = 19, scale = 2) private BigDecimal sgstAmount;
    @Column(nullable = false, precision = 5, scale = 2) private BigDecimal igstRate;
    @Column(nullable = false, precision = 19, scale = 2) private BigDecimal igstAmount;
    @Column(nullable = false, precision = 19, scale = 2) private BigDecimal totalAmount;
}
