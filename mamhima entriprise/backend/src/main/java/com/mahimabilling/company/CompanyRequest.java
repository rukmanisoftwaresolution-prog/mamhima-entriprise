package com.mahimabilling.company;

import jakarta.validation.constraints.*;

public record CompanyRequest(
    @NotBlank @Size(max = 200) String companyName,
    @NotBlank @Pattern(regexp = "^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$", flags = Pattern.Flag.CASE_INSENSITIVE, message = "invalid GSTIN") String gstin,
    @Pattern(regexp = "^$|^[A-Z]{5}[0-9]{4}[A-Z]$", flags = Pattern.Flag.CASE_INSENSITIVE, message = "invalid PAN") String pan,
    @NotBlank @Size(max = 600) String address,
    @NotBlank @Size(max = 100) String state,
    @NotBlank @Pattern(regexp = "^[0-9]{2}$", message = "must be a 2-digit state code") String stateCode,
    @Size(max = 20) String mobile,
    @Email @Size(max = 254) String email,
    @Size(max = 200) String website,
    @Size(max = 150) String bankName,
    @Size(max = 150) String branchName,
    @Pattern(regexp = "^$|^[0-9A-Za-z]{4,40}$", message = "invalid account number") String accountNumber,
    @Pattern(regexp = "^$|^[A-Z]{4}0[A-Z0-9]{6}$", flags = Pattern.Flag.CASE_INSENSITIVE, message = "invalid IFSC code") String ifscCode,
    @Pattern(regexp = "^$|^[A-Za-z0-9.\\-_]{2,100}@[A-Za-z]{2,64}$", message = "invalid UPI id") String upiId,
    @Size(max = 2000) String terms,
    boolean active
) {}
