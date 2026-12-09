package com.mahimabilling.company;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

@Entity
@Table(name = "company_settings")
@Getter @Setter @NoArgsConstructor
public class Company {
    public static final int MAX_IMAGE_BYTES = 512 * 1024;

    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @Column(nullable = false, length = 200) private String companyName;
    @Column(nullable = false, length = 15) private String gstin;
    @Column(length = 10) private String pan;
    @Column(nullable = false, length = 600) private String address;
    @Column(nullable = false, length = 100) private String state;
    @Column(nullable = false, length = 2) private String stateCode;
    @Column(length = 20) private String mobile;
    @Column(length = 254) private String email;
    @Column(length = 200) private String website;
    @Column(length = 150) private String bankName;
    @Column(length = 150) private String branchName;
    @Column(length = 40) private String accountNumber;
    @Column(length = 11) private String ifscCode;
    @Column(length = 100) private String upiId;
    @Column(length = 2000) private String terms;
    @Column(nullable = false) private boolean active = true;

    @JdbcTypeCode(SqlTypes.VARBINARY) @Column(length = MAX_IMAGE_BYTES)
    private byte[] logo;
    @JdbcTypeCode(SqlTypes.VARBINARY) @Column(length = MAX_IMAGE_BYTES)
    private byte[] signature;
}
