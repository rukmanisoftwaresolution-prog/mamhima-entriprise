package com.mahimabilling.product;

import java.math.BigDecimal;
import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Entity
@Table(name = "products", indexes = @Index(name = "idx_product_name", columnList = "productName"))
@Getter @Setter @NoArgsConstructor
public class Product {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @Column(nullable = false, length = 200) private String productName;
    @Column(nullable = false, unique = true, length = 50) private String productCode;
    @Column(length = 8) private String hsnSacCode;
    @Column(length = 1000) private String description;
    @Column(nullable = false, length = 20) private String unit;
    @Column(nullable = false, precision = 5, scale = 2) private BigDecimal gstRate;
    @Column(nullable = false, precision = 19, scale = 2) private BigDecimal defaultRate;
}
