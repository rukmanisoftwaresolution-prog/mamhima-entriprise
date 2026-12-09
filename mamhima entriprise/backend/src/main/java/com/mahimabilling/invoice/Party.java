package com.mahimabilling.invoice;

import jakarta.persistence.Column;
import jakarta.persistence.Embeddable;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/** Snapshot of a billing or shipping party as printed on the invoice. */
@Embeddable
@Getter @Setter @NoArgsConstructor
public class Party {
    @Column(length = 200) private String name;
    @Column(length = 15) private String gstin;
    @Column(length = 600) private String address;
    @Column(length = 100) private String state;
    @Column(length = 200) private String contact;
}
