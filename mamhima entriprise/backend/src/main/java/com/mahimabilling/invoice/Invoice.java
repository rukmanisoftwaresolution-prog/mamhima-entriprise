package com.mahimabilling.invoice;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import com.mahimabilling.company.Company;
import com.mahimabilling.customer.Customer;
import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Entity
@Table(name = "invoices",
    uniqueConstraints = @UniqueConstraint(name = "uk_invoice_company_number", columnNames = {"company_id", "invoice_number"}),
    indexes = {
        @Index(name = "idx_invoice_date", columnList = "invoice_date"),
        @Index(name = "idx_invoice_status", columnList = "status"),
        @Index(name = "idx_invoice_customer", columnList = "customer_id")})
@Getter @Setter @NoArgsConstructor
public class Invoice {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "invoice_number", nullable = false, length = 30) private String invoiceNumber;
    /** Starting year of the Indian financial year (April-March) the invoice belongs to. */
    @Column(nullable = false) private int financialYear;

    @ManyToOne(optional = false, fetch = FetchType.LAZY) @JoinColumn(name = "company_id")
    private Company company;
    @ManyToOne(optional = false, fetch = FetchType.LAZY) @JoinColumn(name = "customer_id")
    private Customer customer;

    @Column(name = "invoice_date", nullable = false) private LocalDate invoiceDate;
    private LocalDate dueDate;
    @Column(nullable = false, length = 120) private String placeOfSupply;
    @Column(nullable = false) private boolean interState;
    @Column(nullable = false) private boolean reverseCharge;
    @Column(length = 20) private String vehicleNumber;
    @Column(length = 50) private String poNumber;
    @Column(length = 50) private String challanNumber;
    @Column(length = 1000) private String notes;

    @Embedded
    @AttributeOverrides({
        @AttributeOverride(name = "name", column = @Column(name = "bill_to_name", nullable = false, length = 200)),
        @AttributeOverride(name = "gstin", column = @Column(name = "bill_to_gstin", length = 15)),
        @AttributeOverride(name = "address", column = @Column(name = "bill_to_address", length = 600)),
        @AttributeOverride(name = "state", column = @Column(name = "bill_to_state", length = 100)),
        @AttributeOverride(name = "contact", column = @Column(name = "bill_to_contact", length = 200))})
    private Party billTo = new Party();

    @Embedded
    @AttributeOverrides({
        @AttributeOverride(name = "name", column = @Column(name = "ship_to_name", nullable = false, length = 200)),
        @AttributeOverride(name = "gstin", column = @Column(name = "ship_to_gstin", length = 15)),
        @AttributeOverride(name = "address", column = @Column(name = "ship_to_address", length = 600)),
        @AttributeOverride(name = "state", column = @Column(name = "ship_to_state", length = 100)),
        @AttributeOverride(name = "contact", column = @Column(name = "ship_to_contact", length = 200))})
    private Party shipTo = new Party();

    @Column(nullable = false, precision = 19, scale = 2) private BigDecimal totalGross = BigDecimal.ZERO;
    @Column(nullable = false, precision = 19, scale = 2) private BigDecimal totalDiscount = BigDecimal.ZERO;
    @Column(nullable = false, precision = 19, scale = 2) private BigDecimal totalTaxable = BigDecimal.ZERO;
    @Column(nullable = false, precision = 19, scale = 2) private BigDecimal totalCgst = BigDecimal.ZERO;
    @Column(nullable = false, precision = 19, scale = 2) private BigDecimal totalSgst = BigDecimal.ZERO;
    @Column(nullable = false, precision = 19, scale = 2) private BigDecimal totalIgst = BigDecimal.ZERO;
    @Column(nullable = false, precision = 19, scale = 2) private BigDecimal roundOff = BigDecimal.ZERO;
    @Column(nullable = false, precision = 19, scale = 2) private BigDecimal grandTotal = BigDecimal.ZERO;
    @Column(nullable = false, length = 400) private String amountInWords;
    @Column(nullable = false, precision = 19, scale = 2) private BigDecimal amountPaid = BigDecimal.ZERO;

    @Enumerated(EnumType.STRING) @Column(nullable = false, length = 15)
    private InvoiceStatus status = InvoiceStatus.PENDING;

    @Column(nullable = false) private Instant createdAt = Instant.now();
    @Column(nullable = false, length = 100) private String createdBy;
    private Instant updatedAt;

    @OneToMany(mappedBy = "invoice", cascade = CascadeType.ALL, orphanRemoval = true)
    @OrderBy("lineNo ASC")
    private List<InvoiceItem> items = new ArrayList<>();

    @OneToMany(mappedBy = "invoice")
    @OrderBy("paymentDate ASC, id ASC")
    private List<Payment> payments = new ArrayList<>();

    public BigDecimal getTotalTax() { return totalCgst.add(totalSgst).add(totalIgst); }
    public BigDecimal getBalanceAmount() { return grandTotal.subtract(amountPaid); }
}
