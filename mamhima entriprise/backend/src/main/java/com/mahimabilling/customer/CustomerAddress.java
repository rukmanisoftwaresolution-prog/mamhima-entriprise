package com.mahimabilling.customer;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Entity
@Table(name = "customer_addresses", uniqueConstraints = @UniqueConstraint(columnNames = {"customer_id", "type"}))
@Getter @Setter @NoArgsConstructor
public class CustomerAddress {
    public enum Type { BILLING, SHIPPING }

    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @ManyToOne(optional = false, fetch = FetchType.LAZY) @JoinColumn(name = "customer_id")
    private Customer customer;
    @Enumerated(EnumType.STRING) @Column(nullable = false, length = 10)
    private Type type;
    @Column(length = 500) private String line;
    @Column(length = 100) private String city;
    @Column(length = 100) private String district;
    @Column(length = 100) private String state;
    @Column(length = 10) private String pinCode;
}
