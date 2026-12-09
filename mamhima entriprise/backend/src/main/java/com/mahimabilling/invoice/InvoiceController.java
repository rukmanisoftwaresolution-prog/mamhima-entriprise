package com.mahimabilling.invoice;

import java.time.LocalDate;
import java.util.List;
import com.mahimabilling.common.PageResponse;
import com.mahimabilling.invoice.InvoiceDtos.*;
import jakarta.validation.Valid;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.CacheControl;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api")
public class InvoiceController {
    private final InvoiceService invoices;
    private final PaymentService payments;
    private final InvoicePdfService pdf;

    public InvoiceController(InvoiceService invoices, PaymentService payments, InvoicePdfService pdf) {
        this.invoices = invoices; this.payments = payments; this.pdf = pdf;
    }

    @GetMapping("/invoices")
    public PageResponse<InvoiceSummary> search(@RequestParam(required = false) String invoiceNumber,
                                               @RequestParam(required = false) String customerName,
                                               @RequestParam(required = false) String gstNumber,
                                               @RequestParam(required = false) String vehicleNumber,
                                               @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
                                               @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to,
                                               @RequestParam(required = false) InvoiceStatus status,
                                               @RequestParam(required = false) Long companyId,
                                               @RequestParam(defaultValue = "0") int page,
                                               @RequestParam(defaultValue = "20") int size) {
        return invoices.search(new InvoiceFilter(invoiceNumber, customerName, gstNumber, vehicleNumber, from, to, status, companyId), page, size);
    }

    @GetMapping("/invoices/{id}")
    public InvoiceResponse get(@PathVariable Long id) { return invoices.get(id); }

    @PostMapping("/invoices") @ResponseStatus(HttpStatus.CREATED) @PreAuthorize("hasAnyRole('ADMIN','ACCOUNTANT')")
    public InvoiceResponse create(@Valid @RequestBody InvoiceRequest request) { return invoices.create(request); }

    @PutMapping("/invoices/{id}") @PreAuthorize("hasAnyRole('ADMIN','ACCOUNTANT')")
    public InvoiceResponse update(@PathVariable Long id, @Valid @RequestBody InvoiceRequest request) { return invoices.update(id, request); }

    @PostMapping("/invoices/{id}/cancel") @PreAuthorize("hasRole('ADMIN')")
    public InvoiceResponse cancel(@PathVariable Long id) { return invoices.cancel(id); }

    @GetMapping("/invoices/{id}/pdf")
    public ResponseEntity<byte[]> pdf(@PathVariable Long id, @RequestParam(defaultValue = "ORIGINAL") InvoicePdfService.CopyType copy) {
        InvoicePdfService.PdfFile file = pdf.render(id, copy);
        return ResponseEntity.ok()
            .contentType(MediaType.APPLICATION_PDF)
            .header(HttpHeaders.CONTENT_DISPOSITION, ContentDisposition.inline().filename(file.fileName()).build().toString())
            .cacheControl(CacheControl.noStore())
            .body(file.content());
    }

    @GetMapping("/invoices/{id}/payments")
    public List<PaymentResponse> payments(@PathVariable Long id) { return payments.list(id); }

    @PostMapping("/invoices/{id}/payments") @ResponseStatus(HttpStatus.CREATED) @PreAuthorize("hasAnyRole('ADMIN','ACCOUNTANT')")
    public PaymentResponse addPayment(@PathVariable Long id, @Valid @RequestBody PaymentRequest request) { return payments.add(id, request); }

    @DeleteMapping("/payments/{id}") @ResponseStatus(HttpStatus.NO_CONTENT) @PreAuthorize("hasAnyRole('ADMIN','ACCOUNTANT')")
    public void deletePayment(@PathVariable Long id) { payments.delete(id); }
}
