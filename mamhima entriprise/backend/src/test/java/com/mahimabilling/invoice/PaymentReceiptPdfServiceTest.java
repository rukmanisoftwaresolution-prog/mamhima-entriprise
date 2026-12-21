package com.mahimabilling.invoice;

import static org.assertj.core.api.Assertions.assertThat;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.io.ByteArrayOutputStream;
import com.openhtmltopdf.pdfboxout.PdfRendererBuilder;
import com.mahimabilling.company.Company;
import com.mahimabilling.customer.Customer;
import org.junit.jupiter.api.Test;

class PaymentReceiptPdfServiceTest {

    @Test
    void receiptNumbersAreStableAndUniquePerPayment() {
        Payment first = payment(101L, "50.00", "37775.00");
        Payment second = payment(102L, "84.00", "37691.00");

        assertThat(PaymentReceiptPdfService.receiptNumber(first))
            .isEqualTo(PaymentReceiptPdfService.receiptNumber(first));
        assertThat(PaymentReceiptPdfService.receiptNumber(second))
            .isEqualTo(PaymentReceiptPdfService.receiptNumber(second));
        assertThat(PaymentReceiptPdfService.receiptNumber(first))
            .isNotEqualTo(PaymentReceiptPdfService.receiptNumber(second));
    }

    @Test
    void receiptHtmlUsesPaymentAmountReferenceAndStoredBalance() {
        Payment payment = payment(101L, "50.00", "37725.00");
        payment.setMode(PaymentMode.UPI);
        payment.setUtrNumber("UTR-50");
        payment.setRemarks("First <part> & pending");

        String html = new PaymentReceiptPdfService(null, null).html(payment);

        assertThat(html).contains("PAYMENT RECEIPT");
        assertThat(html).contains("INV-2026-000001");
        assertThat(html).contains("Krishna &amp; Sons");
        assertThat(html).contains("CUST-001");
        assertThat(html).contains("UPI");
        assertThat(html).contains("UTR-50");
        assertThat(html).contains("50.00");
        assertThat(html).contains("37,725.00");
        assertThat(html).contains("Fifty Only");
        assertThat(html).contains("First &lt;part&gt; &amp; pending");
        assertThat(html).doesNotContain("&ndash;");
    }

    @Test
    void receiptGeneratesValidPdfBytes() throws Exception {
        Payment payment = payment(101L, "50.00", "37725.00");
        String html = new PaymentReceiptPdfService(null, null).html(payment);
        ByteArrayOutputStream output = new ByteArrayOutputStream();

        PdfRendererBuilder builder = new PdfRendererBuilder();
        builder.useFastMode();
        builder.withHtmlContent(html, null);
        builder.toStream(output);
        builder.run();

        byte[] pdf = output.toByteArray();
        assertThat(pdf).startsWith("%PDF".getBytes(java.nio.charset.StandardCharsets.US_ASCII));
        assertThat(pdf.length).isGreaterThan(100);
    }

    @Test
    void xmlSafeHtmlConvertsUnsupportedNamedEntities() {
        assertThat(PaymentReceiptPdfService.xmlSafeHtml("A &ndash; B &mdash; C&nbsp;D"))
            .isEqualTo("A &#8211; B &#8212; C&#160;D");
    }

    private static Payment payment(Long id, String amount, String balanceAfter) {
        Company company = new Company();
        company.setCompanyName("Mahima Enterprises");
        company.setAddress("Balasore");
        company.setGstin("21AABFE5449G1ZS");

        Customer customer = new Customer();
        customer.setCustomerCode("CUST-001");
        customer.setCustomerName("Krishna & Sons");

        Invoice invoice = new Invoice();
        invoice.setId(900L);
        invoice.setInvoiceNumber("INV-2026-000001");
        invoice.setFinancialYear(2026);
        invoice.setInvoiceDate(LocalDate.of(2026, 5, 10));
        invoice.setCompany(company);
        invoice.setCustomer(customer);
        Party party = new Party();
        party.setName("Krishna & Sons");
        party.setAddress("Baleswar");
        invoice.setBillTo(party);

        Payment payment = new Payment();
        payment.setId(id);
        payment.setInvoice(invoice);
        payment.setPaymentDate(LocalDate.of(2026, 5, 11));
        payment.setAmount(new BigDecimal(amount));
        payment.setBalanceAfter(new BigDecimal(balanceAfter));
        payment.setMode(PaymentMode.CASH);
        return payment;
    }
}
