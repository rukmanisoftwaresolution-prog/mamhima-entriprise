package com.mahimabilling.company;

public record CompanyResponse(
    Long id, String companyName, String gstin, String pan, String address, String state, String stateCode,
    String mobile, String email, String website, String bankName, String branchName, String accountNumber,
    String ifscCode, String upiId, String terms, boolean active, String logoDataUrl, String signatureDataUrl) {}
