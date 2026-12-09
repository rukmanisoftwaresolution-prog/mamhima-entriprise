package com.mahimabilling.invoice;

import java.util.List;
import com.mahimabilling.invoice.InvoiceDtos.*;
import org.springframework.stereotype.Component;

@Component
public class InvoiceMapper {

    public InvoiceResponse toResponse(Invoice i) {
        List<ItemResponse> items = i.getItems().stream().map(this::toItem).toList();
        List<PaymentResponse> payments = i.getPayments().stream().map(this::toPayment).toList();
        return new InvoiceResponse(i.getId(), i.getInvoiceNumber(), FinancialYear.label(i.getFinancialYear()),
            i.getCompany().getId(), i.getCompany().getCompanyName(), i.getCustomer().getId(), i.getCustomer().getCustomerName(),
            i.getInvoiceDate(), i.getDueDate(), i.getPlaceOfSupply(), i.isInterState(), i.isReverseCharge(), i.getVehicleNumber(),
            i.getPoNumber(), i.getChallanNumber(), toParty(i.getBillTo()), toParty(i.getShipTo()), i.getNotes(), items,
            taxSummary(i), i.getTotalGross(), i.getTotalDiscount(), i.getTotalTaxable(), i.getTotalCgst(), i.getTotalSgst(),
            i.getTotalIgst(), i.getTotalTax(), i.getRoundOff(), i.getGrandTotal(), i.getAmountInWords(), i.getAmountPaid(),
            i.getBalanceAmount(), i.getStatus(), i.getCreatedAt(), payments);
    }

    public InvoiceSummary toSummary(Invoice i) {
        return new InvoiceSummary(i.getId(), i.getInvoiceNumber(), i.getInvoiceDate(), i.getDueDate(), i.getBillTo().getName(),
            i.getBillTo().getGstin(), i.getVehicleNumber(), i.getGrandTotal(), i.getAmountPaid(), i.getBalanceAmount(),
            i.getStatus(), i.getCompany().getCompanyName());
    }

    public PaymentResponse toPayment(Payment p) {
        Invoice i = p.getInvoice();
        return new PaymentResponse(p.getId(), i.getId(), i.getInvoiceNumber(), i.getBillTo().getName(), p.getPaymentDate(),
            p.getAmount(), p.getBalanceAfter(), p.getMode(), p.getUtrNumber(), p.getChequeNumber(), p.getRemarks(), p.getCreatedBy());
    }

    /** Rebuilds the tax summary from stored lines so it always matches what was printed. */
    public List<TaxSummaryResponse> taxSummary(Invoice i) {
        var grouped = new java.util.TreeMap<java.math.BigDecimal, java.math.BigDecimal[]>();
        for (InvoiceItem it : i.getItems()) {
            java.math.BigDecimal[] row = grouped.computeIfAbsent(it.getGstRate().setScale(2),
                k -> new java.math.BigDecimal[] {java.math.BigDecimal.ZERO.setScale(3), java.math.BigDecimal.ZERO.setScale(2),
                    java.math.BigDecimal.ZERO.setScale(2), java.math.BigDecimal.ZERO.setScale(2), java.math.BigDecimal.ZERO.setScale(2)});
            row[0] = row[0].add(it.getQuantity()); row[1] = row[1].add(it.getTaxableAmount());
            row[2] = row[2].add(it.getCgstAmount()); row[3] = row[3].add(it.getSgstAmount()); row[4] = row[4].add(it.getIgstAmount());
        }
        List<TaxSummaryResponse> out = new java.util.ArrayList<>();
        grouped.forEach((rate, v) -> out.add(new TaxSummaryResponse(rate, v[0], v[1], v[2], v[3], v[4], v[2].add(v[3]).add(v[4]))));
        return out;
    }

    private ItemResponse toItem(InvoiceItem it) {
        return new ItemResponse(it.getId(), it.getLineNo(), it.getDescription(), it.getHsnSac(), it.getQuantity(), it.getUnit(),
            it.getRate(), it.getDiscountPercent(), it.getGrossAmount(), it.getDiscountAmount(), it.getTaxableAmount(), it.getGstRate(),
            it.getCgstRate(), it.getCgstAmount(), it.getSgstRate(), it.getSgstAmount(), it.getIgstRate(), it.getIgstAmount(),
            it.getTotalAmount());
    }

    private PartyDto toParty(Party p) { return new PartyDto(p.getName(), p.getGstin(), p.getAddress(), p.getState(), p.getContact()); }
}
