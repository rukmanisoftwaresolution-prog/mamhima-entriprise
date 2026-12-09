package com.mahimabilling.invoice;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Entity
@Table(name = "invoice_sequence", uniqueConstraints = @UniqueConstraint(name = "uk_sequence_company_year", columnNames = {"company_id", "financial_year"}))
@Getter @Setter @NoArgsConstructor
public class InvoiceSequence {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @Column(name = "company_id", nullable = false) private Long companyId;
    @Column(name = "financial_year", nullable = false) private int financialYear;
    @Column(nullable = false) private long lastNumber;
}
