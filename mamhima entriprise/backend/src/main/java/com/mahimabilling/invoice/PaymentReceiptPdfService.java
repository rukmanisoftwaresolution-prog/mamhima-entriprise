package com.mahimabilling.invoice;

import java.io.ByteArrayOutputStream;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.Map;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import com.mahimabilling.common.ApiException;
import com.mahimabilling.common.AuditService;
import com.mahimabilling.common.Formats;
import com.mahimabilling.company.Company;
import com.mahimabilling.company.ImageSupport;
import com.openhtmltopdf.pdfboxout.PdfRendererBuilder;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.util.HtmlUtils;

@Service
public class PaymentReceiptPdfService {

    public record PdfFile(String fileName, byte[] content) {}

    private final PaymentRepository payments;
    private final AuditService audit;

    public PaymentReceiptPdfService(PaymentRepository payments, AuditService audit) {
        this.payments = payments;
        this.audit = audit;
    }

    @Transactional
    public PdfFile render(Long paymentId) {
        Payment payment = payments.findDetailById(paymentId).orElseThrow(() -> ApiException.notFound("Payment"));
        Invoice invoice = payment.getInvoice();
        String html = html(payment);
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        try {
            PdfRendererBuilder builder = new PdfRendererBuilder();
            builder.useFastMode();
            builder.withHtmlContent(html, null);
            builder.toStream(out);
            builder.run();
        } catch (Exception e) {
            throw new ApiException(HttpStatus.INTERNAL_SERVER_ERROR, "The payment receipt PDF could not be generated");
        }
        audit.log("PAYMENT_RECEIPT_PDF", "Payment", paymentId,
            receiptNumber(payment) + " for " + invoice.getInvoiceNumber());
        return new PdfFile(receiptNumber(payment) + ".pdf", out.toByteArray());
    }

    static String receiptNumber(Payment payment) {
        try {
            MessageDigest digest = MessageDigest.getInstance("SHA-256");
            byte[] hash = digest.digest(("payment:" + payment.getId()).getBytes(StandardCharsets.UTF_8));
            StringBuilder encoded = new StringBuilder(hash.length * 2);
            for (byte value : hash) encoded.append(String.format("%02X", value));
            return "RCPT-" + payment.getInvoice().getFinancialYear() + "-" + encoded;
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException("SHA-256 is unavailable", e);
        }
    }

    String html(Payment payment) {
        Invoice invoice = payment.getInvoice();
        Company company = invoice.getCompany();
        String customerCode = invoice.getCustomer().getCustomerCode();
        String reference = payment.getUtrNumber() != null ? payment.getUtrNumber() :
            payment.getChequeNumber() != null ? payment.getChequeNumber() : "";
        StringBuilder html = new StringBuilder(6000);
        html.append("<html><head><meta charset=\"UTF-8\"/><style>")
            .append("@page { size: A4; margin: 12mm; }")
            .append("body { font-family: Helvetica, Arial, sans-serif; color:#222; font-size:10pt; margin:0; }")
            .append("table { width:100%; border-collapse:collapse; } td, th { border:1px solid #777; padding:7px; vertical-align:top; }")
            .append(".nb { border:none; } .title { font-size:20pt; font-weight:bold; text-align:center; }")
            .append(".company { font-size:17pt; font-weight:bold; } .right { text-align:right; } .label { color:#555; font-size:8pt; }")
            .append(".amount { font-size:15pt; font-weight:bold; } .footer { margin-top:35px; }")
            .append("</style></head><body>");

        html.append("<table><tr><td class=\"nb\" style=\"width:18%\">");
        String logo = ImageSupport.toDataUrl(company.getLogo());
        if (logo != null) html.append("<img src=\"").append(logo).append("\" style=\"max-height:70px; max-width:110px\"/>");
        html.append("</td><td class=\"nb\"><div class=\"company\">").append(e(company.getCompanyName())).append("</div>")
            .append("<div>").append(e(company.getAddress())).append("</div>")
            .append("<div>GSTIN: ").append(e(company.getGstin()));
        if (company.getMobile() != null) html.append("   Mobile: ").append(e(company.getMobile()));
        if (company.getEmail() != null) html.append("   Email: ").append(e(company.getEmail()));
        html.append("</div></td></tr></table>");

        html.append("<div class=\"title\">PAYMENT RECEIPT</div>");
        html.append("<table><tr><td><div class=\"label\">Receipt number</div><b>")
            .append(e(receiptNumber(payment))).append("</b></td><td><div class=\"label\">Receipt date</div><b>")
            .append(e(Formats.date(payment.getPaymentDate()))).append("</b></td></tr></table>");

        html.append("<table><tr><td style=\"width:50%\"><div class=\"label\">Received from</div><b>")
            .append(e(invoice.getBillTo().getName())).append("</b>");
        if (customerCode != null) html.append("<br/>Customer code: ").append(e(customerCode));
        html.append("<br/>").append(e(invoice.getBillTo().getAddress()));
        html.append("</td><td><div class=\"label\">Invoice</div><b>").append(e(invoice.getInvoiceNumber())).append("</b>")
            .append("<br/>Invoice date: ").append(e(Formats.date(invoice.getInvoiceDate()))).append("</td></tr></table>");

        html.append("<table><tr><td><div class=\"label\">Payment amount</div><span class=\"amount\">₹ ")
            .append(e(Formats.money(payment.getAmount()))).append("</span></td>")
            .append("<td><div class=\"label\">Payment mode</div><b>").append(e(payment.getMode().name())).append("</b></td></tr>");
        html.append("<tr><td><div class=\"label\">UTR / Transaction ID / Cheque number</div>")
            .append(e(reference)).append("</td><td><div class=\"label\">Outstanding balance after payment</div><b>₹ ")
            .append(e(Formats.money(payment.getBalanceAfter()))).append("</b></td></tr>");
        html.append("<tr><td colspan=\"2\"><div class=\"label\">Payment remarks</div>")
            .append(e(payment.getRemarks())).append("</td></tr></table>");

        html.append("<table><tr><td><div class=\"label\">Amount received in words</div><b>")
            .append(e(AmountInWords.of(payment.getAmount()))).append("</b></td></tr></table>");

        html.append("<table class=\"footer\"><tr><td class=\"nb\" style=\"width:50%; height:90px;\">")
            .append("<b>Authorized signature</b>");
        String signature = ImageSupport.toDataUrl(company.getSignature());
        if (signature != null) html.append("<br/><img src=\"").append(signature).append("\" style=\"max-height:55px; max-width:150px\"/>");
        html.append("</td><td class=\"nb\" style=\"width:50%; height:90px;\"><b>Company stamp</b><br/><div style=\"height:55px\"></div></td></tr></table>");
        html.append("<div style=\"text-align:center; margin-top:20px;\"><b>Thank you</b></div>");
        html.append("</body></html>");
        return xmlSafeHtml(html.toString());
    }

    private static String e(Object value) {
        return HtmlUtils.htmlEscape(value == null ? "" : value.toString());
    }

    private static final Pattern NAMED_ENTITY = Pattern.compile("&([A-Za-z][A-Za-z0-9]+);");
    private static final Map<String, String> XML_SAFE_ENTITIES = Map.ofEntries(
        Map.entry("nbsp", "&#160;"), Map.entry("ndash", "&#8211;"), Map.entry("mdash", "&#8212;"),
        Map.entry("hellip", "&#8230;"), Map.entry("middot", "&#183;"), Map.entry("bull", "&#8226;"),
        Map.entry("copy", "&#169;"), Map.entry("reg", "&#174;"), Map.entry("trade", "&#8482;"),
        Map.entry("laquo", "&#171;"), Map.entry("raquo", "&#187;"), Map.entry("lsquo", "&#8216;"),
        Map.entry("rsquo", "&#8217;"), Map.entry("ldquo", "&#8220;"), Map.entry("rdquo", "&#8221;"),
        Map.entry("le", "&#8804;"), Map.entry("ge", "&#8805;"), Map.entry("times", "&#215;"),
        Map.entry("divide", "&#247;"));

    static String xmlSafeHtml(String html) {
        Matcher matcher = NAMED_ENTITY.matcher(html);
        StringBuffer result = new StringBuffer();
        while (matcher.find()) {
            String name = matcher.group(1);
            if ("amp".equalsIgnoreCase(name) || "lt".equalsIgnoreCase(name) || "gt".equalsIgnoreCase(name)
                || "quot".equalsIgnoreCase(name) || "apos".equalsIgnoreCase(name)) continue;
            String replacement = XML_SAFE_ENTITIES.get(name.toLowerCase());
            if (replacement == null) {
                String unescaped = HtmlUtils.htmlUnescape(matcher.group());
                replacement = unescaped.equals(matcher.group()) ? " " : unescaped;
            }
            matcher.appendReplacement(result, Matcher.quoteReplacement(replacement));
        }
        matcher.appendTail(result);
        return result.toString();
    }
}
