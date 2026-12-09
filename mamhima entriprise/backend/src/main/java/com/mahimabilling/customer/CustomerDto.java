package com.mahimabilling.customer;

import java.math.BigDecimal;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;

/** Customer API payload. Optional text fields accept an empty string. */
public record CustomerDto(
    Long id,
    @NotBlank @Size(max = 150) String customerName,
    @Size(max = 150) String companyName,
    @NotBlank @Size(max = 50) String customerCode,
    @Pattern(regexp = "^$|^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$", flags = Pattern.Flag.CASE_INSENSITIVE, message = "invalid GST number") String gstNumber,
    @Pattern(regexp = "^$|^[A-Z]{5}[0-9]{4}[A-Z]$", flags = Pattern.Flag.CASE_INSENSITIVE, message = "invalid PAN number") String panNumber,
    @Size(max = 150) String contactPerson,
    @Pattern(regexp = "^$|^[0-9]{10}$", message = "must be 10 digits") String mobileNumber,
    @Pattern(regexp = "^$|^[0-9]{10}$", message = "must be 10 digits") String alternateMobileNumber,
    @Email @Size(max = 254) String email,
    @Valid AddressDto billingAddress,
    @Valid AddressDto shippingAddress,
    @NotNull @DecimalMin("0.00") @Digits(integer = 15, fraction = 2) BigDecimal creditLimit,
    @NotNull @Min(0) @Max(3650) Integer creditDays,
    @NotNull @Digits(integer = 15, fraction = 2) BigDecimal openingBalance
) {
    public record AddressDto(
        @Size(max = 500) String line,
        @Size(max = 100) String city,
        @Size(max = 100) String district,
        @Size(max = 100) String state,
        @Pattern(regexp = "^$|^[0-9]{6}$", message = "must be 6 digits") String pinCode) {}
}
