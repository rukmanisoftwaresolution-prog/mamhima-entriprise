package com.mahimabilling.invoice;

import org.springframework.http.CacheControl;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api")
public class PaymentReceiptController {
    private final PaymentReceiptPdfService receipts;

    public PaymentReceiptController(PaymentReceiptPdfService receipts) {
        this.receipts = receipts;
    }

    @GetMapping("/payments/{id}/receipt/pdf")
    @PreAuthorize("hasAnyRole('ADMIN','ACCOUNTANT','VIEWER')")
    public ResponseEntity<byte[]> receipt(@PathVariable Long id) {
        PaymentReceiptPdfService.PdfFile file = receipts.render(id);
        return ResponseEntity.ok()
            .contentType(MediaType.APPLICATION_PDF)
            .header(HttpHeaders.CONTENT_DISPOSITION, ContentDisposition.inline().filename(file.fileName()).build().toString())
            .cacheControl(CacheControl.noStore())
            .body(file.content());
    }
}
