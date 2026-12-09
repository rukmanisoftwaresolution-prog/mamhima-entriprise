package com.mahimabilling.invoice;

import java.math.BigDecimal;
import java.util.List;
import com.mahimabilling.common.ApiException;
import com.mahimabilling.common.AuditService;
import com.mahimabilling.common.BusinessTime;
import com.mahimabilling.invoice.InvoiceDtos.PaymentRequest;
import com.mahimabilling.invoice.InvoiceDtos.PaymentResponse;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class PaymentService {
    private final InvoiceRepository invoices;
    private final PaymentRepository payments;
    private final InvoiceMapper mapper;
    private final AuditService audit;

    public PaymentService(InvoiceRepository invoices, PaymentRepository payments, InvoiceMapper mapper, AuditService audit) {
        this.invoices = invoices; this.payments = payments; this.mapper = mapper; this.audit = audit;
    }

    @Transactional(readOnly = true)
    public List<PaymentResponse> list(Long invoiceId) {
        if (!invoices.existsById(invoiceId)) throw ApiException.notFound("Invoice");
        return invoices.findDetailById(invoiceId).orElseThrow().getPayments().stream().map(mapper::toPayment).toList();
    }

    @Transactional
    public PaymentResponse add(Long invoiceId, PaymentRequest r) {
        // The row lock makes concurrent payments on one invoice queue up, so the balance check cannot be bypassed.
        Invoice invoice = invoices.lockById(invoiceId).orElseThrow(() -> ApiException.notFound("Invoice"));
        if (invoice.getStatus() == InvoiceStatus.CANCELLED) throw ApiException.badRequest("Payments cannot be recorded on a cancelled invoice");
        if (r.paymentDate().isAfter(BusinessTime.today())) throw ApiException.badRequest("Payment date cannot be in the future");
        if (r.paymentDate().isBefore(invoice.getInvoiceDate())) throw ApiException.badRequest("Payment date cannot be before the invoice date");

        BigDecimal amount = r.amount().setScale(2, java.math.RoundingMode.HALF_UP);
        if (amount.compareTo(invoice.getBalanceAmount()) > 0) {
            throw ApiException.badRequest("Amount exceeds the outstanding balance of " + invoice.getBalanceAmount());
        }
        String utr = blankToNull(r.utrNumber());
        String cheque = blankToNull(r.chequeNumber());
        if (r.mode().requiresUtr() && utr == null) throw ApiException.badRequest("UTR number is required for " + r.mode());
        if (r.mode() == PaymentMode.CHEQUE && cheque == null) throw ApiException.badRequest("Cheque number is required for cheque payments");

        Payment payment = new Payment();
        payment.setInvoice(invoice);
        payment.setPaymentDate(r.paymentDate());
        payment.setAmount(amount);
        payment.setMode(r.mode());
        payment.setUtrNumber(r.mode().requiresUtr() ? utr : null);
        payment.setChequeNumber(r.mode() == PaymentMode.CHEQUE ? cheque : null);
        payment.setRemarks(blankToNull(r.remarks()));
        payment.setCreatedBy(AuditService.currentUsername());
        payment.setBalanceAfter(BigDecimal.ZERO.setScale(2));
        invoice.getPayments().add(payment);
        payments.save(payment);
        recompute(invoice);
        audit.log("PAYMENT_RECORDED", "Invoice", invoiceId, invoice.getInvoiceNumber() + " amount " + amount + " via " + r.mode());
        return mapper.toPayment(payment);
    }

    @Transactional
    public void delete(Long paymentId) {
        Payment found = payments.findDetailById(paymentId).orElseThrow(() -> ApiException.notFound("Payment"));
        Invoice invoice = invoices.lockById(found.getInvoice().getId()).orElseThrow();
        Payment payment = invoice.getPayments().stream().filter(p -> p.getId().equals(paymentId)).findFirst().orElseThrow();
        invoice.getPayments().remove(payment);
        payments.delete(payment);
        recompute(invoice);
        audit.log("PAYMENT_DELETED", "Invoice", invoice.getId(), invoice.getInvoiceNumber() + " amount " + payment.getAmount());
    }

    /** Recomputes the paid total, each payment's running balance and the invoice status from the payment list. */
    private void recompute(Invoice invoice) {
        List<Payment> ordered = invoice.getPayments().stream()
            .sorted(java.util.Comparator.comparing(Payment::getPaymentDate).thenComparing(p -> p.getId() == null ? Long.MAX_VALUE : p.getId())).toList();
        BigDecimal paid = BigDecimal.ZERO.setScale(2);
        for (Payment p : ordered) {
            paid = paid.add(p.getAmount());
            p.setBalanceAfter(invoice.getGrandTotal().subtract(paid));
        }
        invoice.setAmountPaid(paid);
        if (paid.compareTo(invoice.getGrandTotal()) >= 0) invoice.setStatus(InvoiceStatus.PAID);
        else invoice.setStatus(paid.signum() > 0 ? InvoiceStatus.PARTIAL_PAID : InvoiceStatus.PENDING);
        invoice.setUpdatedAt(java.time.Instant.now());
    }

    private static String blankToNull(String s) { return s == null || s.isBlank() ? null : s.trim(); }
}
