package com.mahimabilling.invoice;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;

public final class InvoiceDtos {
    private InvoiceDtos() {}

    public record PartyDto(
        @NotBlank @Size(max = 200) String name,
        @Pattern(regexp = "^$|^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$", flags = Pattern.Flag.CASE_INSENSITIVE, message = "invalid GSTIN") String gstin,
        @Size(max = 600) String address,
        @Size(max = 100) String state,
        @Size(max = 200) String contact) {}

    public record ItemRequest(
        @NotBlank @Size(max = 500) String description,
        @Pattern(regexp = "^$|^[0-9]{4,8}$", message = "HSN/SAC must be 4-8 digits") String hsnSac,
        @NotNull @DecimalMin(value = "0.001", message = "must be greater than 0") @Digits(integer = 12, fraction = 3) BigDecimal quantity,
        @NotBlank @Size(max = 20) String unit,
        @NotNull @DecimalMin("0.00") @Digits(integer = 13, fraction = 2) BigDecimal rate,
        @NotNull @DecimalMin("0.00") @DecimalMax("100.00") @Digits(integer = 3, fraction = 2) BigDecimal discountPercent,
        @NotNull @DecimalMin("0.00") @DecimalMax("100.00") @Digits(integer = 3, fraction = 2) BigDecimal gstRate) {}

    public record InvoiceRequest(
        @NotNull Long companyId,
        @NotNull Long customerId,
        @NotNull LocalDate invoiceDate,
        LocalDate dueDate,
        @NotBlank @Size(max = 120) @Pattern(regexp = "^.*\\([0-9]{2}\\)\\s*$", message = "must end with the state code, e.g. Odisha (21)") String placeOfSupply,
        boolean reverseCharge,
        @Size(max = 20) String vehicleNumber,
        @Size(max = 50) String poNumber,
        @Size(max = 50) String challanNumber,
        @NotNull @Valid PartyDto billTo,
        @NotNull @Valid PartyDto shipTo,
        @Size(max = 1000) String notes,
        @NotNull @Size(min = 1, max = 100, message = "must contain 1 to 100 items") List<@Valid @NotNull ItemRequest> items) {}

    public record ItemResponse(Long id, int lineNo, String description, String hsnSac, BigDecimal quantity, String unit, BigDecimal rate,
                               BigDecimal discountPercent, BigDecimal grossAmount, BigDecimal discountAmount, BigDecimal taxableAmount,
                               BigDecimal gstRate, BigDecimal cgstRate, BigDecimal cgstAmount, BigDecimal sgstRate, BigDecimal sgstAmount,
                               BigDecimal igstRate, BigDecimal igstAmount, BigDecimal totalAmount) {}

    public record TaxSummaryResponse(BigDecimal gstRate, BigDecimal quantity, BigDecimal taxableAmount, BigDecimal cgstAmount,
                                     BigDecimal sgstAmount, BigDecimal igstAmount, BigDecimal totalTax) {}

    public record PaymentResponse(Long id, Long invoiceId, String invoiceNumber, String customerName, LocalDate paymentDate,
                                  BigDecimal amount, BigDecimal balanceAfter, PaymentMode mode, String utrNumber,
                                  String chequeNumber, String remarks, String createdBy) {}

    public record InvoiceResponse(Long id, String invoiceNumber, String financialYear, Long companyId, String companyName,
                                  Long customerId, String customerName, LocalDate invoiceDate, LocalDate dueDate, String placeOfSupply,
                                  boolean interState, boolean reverseCharge, String vehicleNumber, String poNumber, String challanNumber,
                                  PartyDto billTo, PartyDto shipTo, String notes, List<ItemResponse> items,
                                  List<TaxSummaryResponse> taxSummary, BigDecimal totalGross, BigDecimal totalDiscount,
                                  BigDecimal totalTaxable, BigDecimal totalCgst, BigDecimal totalSgst, BigDecimal totalIgst,
                                  BigDecimal totalTax, BigDecimal roundOff, BigDecimal grandTotal, String amountInWords,
                                  BigDecimal amountPaid, BigDecimal balanceAmount, InvoiceStatus status, Instant createdAt,
                                  List<PaymentResponse> payments) {}

    public record InvoiceSummary(Long id, String invoiceNumber, LocalDate invoiceDate, LocalDate dueDate, String customerName,
                                 String customerGstin, String vehicleNumber, BigDecimal grandTotal, BigDecimal amountPaid,
                                 BigDecimal balanceAmount, InvoiceStatus status, String companyName) {}

    public record PaymentRequest(
        @NotNull LocalDate paymentDate,
        @NotNull @DecimalMin(value = "0.01", message = "must be greater than 0") @Digits(integer = 15, fraction = 2) BigDecimal amount,
        @NotNull PaymentMode mode,
        @Size(max = 50) String utrNumber,
        @Size(max = 50) String chequeNumber,
        @Size(max = 500) String remarks) {}

    public record InvoiceFilter(String invoiceNumber, String customerName, String gstNumber, String vehicleNumber, LocalDate from,
                                LocalDate to, InvoiceStatus status, Long companyId) {}
}
