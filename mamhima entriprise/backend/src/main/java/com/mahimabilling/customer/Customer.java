package com.mahimabilling.customer;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.List;
import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Entity
@Table(name = "customers", indexes = @Index(name = "idx_customer_name", columnList = "customerName"))
@Getter @Setter @NoArgsConstructor
public class Customer {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @Column(nullable = false, length = 150) private String customerName;
    @Column(length = 150) private String companyName;
    @Column(nullable = false, unique = true, length = 50) private String customerCode;
    @Column(length = 15) private String gstNumber;
    @Column(length = 10) private String panNumber;
    @Column(length = 150) private String contactPerson;
    @Column(length = 10) private String mobileNumber;
    @Column(length = 10) private String alternateMobileNumber;
    @Column(length = 254) private String email;
    @Column(nullable = false, precision = 19, scale = 2) private BigDecimal creditLimit = BigDecimal.ZERO;
    @Column(nullable = false) private int creditDays;
    @Column(nullable = false, precision = 19, scale = 2) private BigDecimal openingBalance = BigDecimal.ZERO;

    @OneToMany(mappedBy = "customer", cascade = CascadeType.ALL, orphanRemoval = true)
    private List<CustomerAddress> addresses = new ArrayList<>();

    public CustomerAddress address(CustomerAddress.Type type) {
        return addresses.stream().filter(a -> a.getType() == type).findFirst().orElse(null);
    }
}
