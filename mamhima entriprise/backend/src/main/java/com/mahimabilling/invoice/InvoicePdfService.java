package com.mahimabilling.invoice;

import java.awt.image.BufferedImage;
import java.io.ByteArrayOutputStream;
import java.math.BigDecimal;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.util.Base64;
import java.util.Map;
import javax.imageio.ImageIO;
import com.google.zxing.BarcodeFormat;
import com.google.zxing.EncodeHintType;
import com.google.zxing.common.BitMatrix;
import com.google.zxing.qrcode.QRCodeWriter;
import com.google.zxing.qrcode.decoder.ErrorCorrectionLevel;
import com.mahimabilling.common.ApiException;
import com.mahimabilling.common.AuditService;
import com.mahimabilling.common.Formats;
import com.mahimabilling.company.Company;
import com.mahimabilling.company.ImageSupport;
import com.openhtmltopdf.pdfboxout.PdfRendererBuilder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.util.HtmlUtils;

@Service
public class InvoicePdfService {

    public enum CopyType {
        ORIGINAL("Original Copy"), DUPLICATE("Duplicate Copy"), TRIPLICATE("Triplicate Copy");
        final String label;
        CopyType(String label) { this.label = label; }
    }

    public record PdfFile(String fileName, byte[] content) {}

    private final InvoiceService invoices;
    private final InvoiceMapper mapper;
    private final AuditService audit;

    public InvoicePdfService(InvoiceService invoices, InvoiceMapper mapper, AuditService audit) {
        this.invoices = invoices; this.mapper = mapper; this.audit = audit;
    }

    @Transactional
    public PdfFile render(Long invoiceId, CopyType copy) {
        Invoice invoice = invoices.find(invoiceId);
        String html = html(invoice, copy);
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        try {
            PdfRendererBuilder builder = new PdfRendererBuilder();
            builder.useFastMode();
            builder.withHtmlContent(html, null);
            builder.toStream(out);
            builder.run();
        } catch (Exception e) {
            throw new ApiException(org.springframework.http.HttpStatus.INTERNAL_SERVER_ERROR, "The PDF could not be generated");
        }
        audit.log("INVOICE_PDF", "Invoice", invoiceId, invoice.getInvoiceNumber() + " " + copy);
        return new PdfFile(invoice.getInvoiceNumber() + ".pdf", out.toByteArray());
    }

    String html(Invoice inv, CopyType copy) {
        Company co = inv.getCompany();
        boolean inter = inv.isInterState();
        StringBuilder h = new StringBuilder(8192);
        h.append("<html xmlns=\"http://www.w3.org/1999/xhtml\"><head><meta charset=\"UTF-8\"/><style>")
            .append("@page { size: A4; margin: 8mm; }")
            .append("body { font-family: Helvetica, Arial, sans-serif; font-size: 8.5pt; color: #111; margin: 0; }")
            .append("table { width: 100%; border-collapse: collapse; }")
            .append("td, th { border: 0.6pt solid #333; padding: 2pt 3pt; vertical-align: top; }")
            .append("th { background: #f0f0f0; font-size: 7.5pt; text-align: center; }")
            .append(".r { text-align: right; } .c { text-align: center; } .b { font-weight: bold; } .nb { border: none; }")
            .append(".title { font-size: 11pt; font-weight: bold; text-decoration: underline; text-align: center; }")
            .append(".co { font-size: 17pt; font-weight: bold; text-align: center; }")
            .append(".items td { border-top: none; border-bottom: none; } .items tr.last td { border-bottom: 0.6pt solid #333; }")
            .append(".wm { position: fixed; top: 330pt; left: 40pt; width: 520pt; white-space: nowrap; text-align: center; font-size: 52pt; font-weight: bold;")
            .append(" color: #ececec; transform: rotate(-35deg); z-index: -1; }")
            .append(".small { font-size: 7.5pt; }")
            .append("</style></head><body>");

        h.append("<div class=\"wm\">").append(e(copy.label.toUpperCase())).append("</div>");

        h.append("<table><tr><td class=\"nb\" style=\"width:33%\"><span class=\"b\">GSTIN : ").append(e(co.getGstin())).append("</span></td>")
            .append("<td class=\"nb title\" style=\"width:34%\">TAX INVOICE</td>")
            .append("<td class=\"nb r\" style=\"width:33%\"><i>").append(e(copy.label)).append("</i></td></tr></table>");

        h.append("<table><tr><td class=\"nb\" style=\"width:14%\">");
        String logo = ImageSupport.toDataUrl(co.getLogo());
        if (logo != null) h.append("<img src=\"").append(logo).append("\" style=\"max-height:48pt; max-width:80pt\"/>");
        h.append("</td><td class=\"nb c\"><div class=\"co\">").append(e(co.getCompanyName())).append("</div><div>")
            .append(e(co.getAddress())).append("</div>");
        h.append("<div class=\"small\">").append(join(" | ", label("Mobile", co.getMobile()), label("Email", co.getEmail()),
            label("Web", co.getWebsite()), label("PAN", co.getPan()))).append("</div>");
        h.append("</td><td class=\"nb\" style=\"width:14%\"></td></tr></table>");

        h.append("<table><tr><td style=\"width:50%\"><table class=\"nb\">")
            .append(kv("Invoice No.", inv.getInvoiceNumber())).append(kv("Dated", Formats.date(inv.getInvoiceDate())))
            .append(kv("Due Date", Formats.date(inv.getDueDate()))).append(kv("Place of Supply", inv.getPlaceOfSupply()))
            .append("</table></td><td style=\"width:50%\"><table class=\"nb\">")
            .append(kv("Reverse Charge", inv.isReverseCharge() ? "Y" : "N")).append(kv("Vehicle No.", inv.getVehicleNumber()))
            .append(kv("PO Number", inv.getPoNumber())).append(kv("Challan No.", inv.getChallanNumber()))
            .append("</table></td></tr></table>");

        h.append("<table><tr><td style=\"width:50%\">").append(party("Billed to", inv.getBillTo()))
            .append("</td><td style=\"width:50%\">").append(party("Shipped to", inv.getShipTo())).append("</td></tr></table>");

        h.append("<table class=\"items\"><thead><tr><th style=\"width:3%\">S.N.</th><th>Description of Goods</th><th style=\"width:7%\">HSN/SAC</th>")
            .append("<th style=\"width:8%\">Qty.</th><th style=\"width:5%\">Unit</th><th style=\"width:8%\">Rate</th><th style=\"width:5%\">Disc %</th>")
            .append("<th style=\"width:9%\">Taxable Amt.</th>");
        if (inter) h.append("<th style=\"width:6%\">IGST Rate</th><th style=\"width:9%\">IGST Amt.</th>");
        else h.append("<th style=\"width:5%\">CGST Rate</th><th style=\"width:7%\">CGST Amt.</th><th style=\"width:5%\">SGST Rate</th><th style=\"width:7%\">SGST Amt.</th>");
        h.append("<th style=\"width:10%\">Amount (Rs.)</th></tr></thead><tbody>");

        BigDecimal totalQty = BigDecimal.ZERO;
        int count = inv.getItems().size();
        for (InvoiceItem it : inv.getItems()) {
            totalQty = totalQty.add(it.getQuantity());
            h.append("<tr><td class=\"c\">").append(it.getLineNo()).append("</td><td>").append(e(it.getDescription())).append("</td><td class=\"c\">")
                .append(e(it.getHsnSac())).append("</td><td class=\"r\">").append(Formats.quantity(it.getQuantity())).append("</td><td>")
                .append(e(it.getUnit())).append("</td><td class=\"r\">").append(Formats.money(it.getRate())).append("</td><td class=\"r\">")
                .append(Formats.percent(it.getDiscountPercent())).append("</td><td class=\"r\">").append(Formats.money(it.getTaxableAmount())).append("</td>");
            if (inter) h.append("<td class=\"r\">").append(Formats.percent(it.getIgstRate())).append("%</td><td class=\"r\">").append(Formats.money(it.getIgstAmount())).append("</td>");
            else h.append("<td class=\"r\">").append(Formats.percent(it.getCgstRate())).append("%</td><td class=\"r\">").append(Formats.money(it.getCgstAmount()))
                .append("</td><td class=\"r\">").append(Formats.percent(it.getSgstRate())).append("%</td><td class=\"r\">").append(Formats.money(it.getSgstAmount())).append("</td>");
            h.append("<td class=\"r\">").append(Formats.money(it.getTotalAmount())).append("</td></tr>");
        }
        int cols = inter ? 10 : 12;
        h.append("<tr class=\"last\"><td colspan=\"").append(cols).append("\" style=\"height:").append(Math.max(10, (11 - count) * 17)).append("pt\">&#160;</td></tr>");
        h.append("<tr><td colspan=\"3\" class=\"b r\">Grand Total</td><td class=\"r b\">").append(Formats.quantity(totalQty)).append("</td><td colspan=\"")
            .append(cols - 5).append("\" class=\"r b\">Total (incl. round off ").append(Formats.money(inv.getRoundOff())).append(")</td><td class=\"r b\">")
            .append(Formats.money(inv.getGrandTotal())).append("</td></tr></tbody></table>");

        h.append("<table><tr><td style=\"width:58%\"><table><thead><tr><th>Tax Rate</th><th>Main Qty</th><th>Taxable Amt.</th><th>CGST Amt.</th><th>SGST Amt.</th><th>IGST Amt.</th><th>Total Tax</th></tr></thead><tbody>");
        for (var row : mapper.taxSummary(inv)) {
            h.append("<tr><td class=\"c\">").append(Formats.percent(row.gstRate())).append("%</td><td class=\"r\">").append(Formats.quantity(row.quantity()))
                .append("</td><td class=\"r\">").append(Formats.money(row.taxableAmount())).append("</td><td class=\"r\">").append(Formats.money(row.cgstAmount()))
                .append("</td><td class=\"r\">").append(Formats.money(row.sgstAmount())).append("</td><td class=\"r\">").append(Formats.money(row.igstAmount()))
                .append("</td><td class=\"r\">").append(Formats.money(row.totalTax())).append("</td></tr>");
        }
        h.append("<tr class=\"b\"><td class=\"c\">Total</td><td class=\"r\">").append(Formats.quantity(totalQty)).append("</td><td class=\"r\">").append(Formats.money(inv.getTotalTaxable()))
            .append("</td><td class=\"r\">").append(Formats.money(inv.getTotalCgst())).append("</td><td class=\"r\">").append(Formats.money(inv.getTotalSgst()))
            .append("</td><td class=\"r\">").append(Formats.money(inv.getTotalIgst())).append("</td><td class=\"r\">").append(Formats.money(inv.getTotalTax()))
            .append("</td></tr></tbody></table></td><td style=\"width:42%\"><table class=\"nb\">")
            .append(kv("Total before discount", Formats.money(inv.getTotalGross()))).append(kv("Discount", Formats.money(inv.getTotalDiscount())))
            .append(kv("Taxable amount", Formats.money(inv.getTotalTaxable()))).append(kv("Total tax", Formats.money(inv.getTotalTax())))
            .append(kv("Round off", Formats.money(inv.getRoundOff()))).append(kv("Grand total", Formats.money(inv.getGrandTotal())))
            .append(kv("Received", Formats.money(inv.getAmountPaid()))).append(kv("Balance", Formats.money(inv.getBalanceAmount())))
            .append("</table></td></tr></table>");

        h.append("<table><tr><td class=\"b\">Amount in words: Rupees ").append(e(inv.getAmountInWords())).append("</td></tr></table>");

        String qr = upiQr(co, inv);
        h.append("<table><tr><td style=\"width:").append(qr == null ? "100" : "75").append("%\"><div class=\"b\">Bank Details</div>")
            .append("<div>Bank Name: ").append(e(co.getBankName())).append(", Branch: ").append(e(co.getBranchName())).append("</div>")
            .append("<div>A/C No.: ").append(e(co.getAccountNumber())).append(" &#160; IFSC Code: ").append(e(co.getIfscCode())).append("</div>")
            .append("<div>UPI Id: ").append(e(co.getUpiId())).append("</div></td>");
        if (qr != null) h.append("<td class=\"c small\" style=\"width:25%\"><img src=\"").append(qr).append("\" style=\"width:78pt;height:78pt\"/><div>Scan to pay balance via UPI</div></td>");
        h.append("</tr></table>");

        h.append("<table><tr><td style=\"width:50%\"><div class=\"b\">Terms &amp; Conditions</div><div class=\"small\">")
            .append(e(co.getTerms() == null || co.getTerms().isBlank() ? "E.& O.E. Goods once sold will not be taken back." : co.getTerms()).replace("\n", "<br/>"))
            .append("</div>");
        if (inv.getNotes() != null) h.append("<div class=\"small\"><b>Notes:</b> ").append(e(inv.getNotes())).append("</div>");
        h.append("</td><td style=\"width:50%\" class=\"r\"><div class=\"b\">For ").append(e(co.getCompanyName())).append("</div>");
        String sig = ImageSupport.toDataUrl(co.getSignature());
        h.append(sig != null ? "<div><img src=\"" + sig + "\" style=\"max-height:44pt; max-width:140pt\"/></div>" : "<div style=\"height:44pt\">&#160;</div>")
            .append("<div class=\"b\">Authorised Signatory</div></td></tr>")
            .append("<tr><td style=\"height:42pt\"><span class=\"b\">Receiver's Signature :</span></td><td class=\"small c\">This is a computer generated invoice.</td></tr></table>");

        return h.append("</body></html>").toString();
    }

    private static String party(String title, Party p) {
        StringBuilder s = new StringBuilder("<div class=\"b\"><i>").append(e(title)).append(" :</i></div><div class=\"b\">").append(e(p.getName())).append("</div>");
        if (p.getAddress() != null) s.append("<div>").append(e(p.getAddress())).append("</div>");
        if (p.getState() != null) s.append("<div>State: ").append(e(p.getState())).append("</div>");
        s.append("<div>GSTIN / UIN : ").append(e(p.getGstin())).append("</div>");
        if (p.getContact() != null) s.append("<div>Contact: ").append(e(p.getContact())).append("</div>");
        return s.toString();
    }

    private static String kv(String key, String value) {
        return "<tr><td class=\"nb\" style=\"width:48%\">" + e(key) + "</td><td class=\"nb\">: " + e(value) + "</td></tr>";
    }

    private static String label(String name, String value) { return value == null || value.isBlank() ? null : name + ": " + value; }

    private static String join(String sep, String... parts) {
        StringBuilder sb = new StringBuilder();
        for (String p : parts) if (p != null) sb.append(sb.length() > 0 ? sep : "").append(e(p));
        return sb.toString();
    }

    private static String e(String s) { return s == null ? "" : HtmlUtils.htmlEscape(s, "UTF-8"); }

    /** UPI payment QR for the outstanding balance; omitted when there is no UPI id or nothing is due. */
    private static String upiQr(Company co, Invoice inv) {
        if (co.getUpiId() == null || co.getUpiId().isBlank() || inv.getBalanceAmount().signum() <= 0) return null;
        String uri = "upi://pay?pa=" + enc(co.getUpiId()) + "&pn=" + enc(co.getCompanyName()) + "&am=" + inv.getBalanceAmount().toPlainString()
            + "&cu=INR&tn=" + enc("Invoice " + inv.getInvoiceNumber());
        try {
            BitMatrix matrix = new QRCodeWriter().encode(uri, BarcodeFormat.QR_CODE, 220, 220,
                Map.of(EncodeHintType.ERROR_CORRECTION, ErrorCorrectionLevel.M, EncodeHintType.MARGIN, 1));
            BufferedImage image = new BufferedImage(matrix.getWidth(), matrix.getHeight(), BufferedImage.TYPE_INT_RGB);
            for (int x = 0; x < matrix.getWidth(); x++)
                for (int y = 0; y < matrix.getHeight(); y++) image.setRGB(x, y, matrix.get(x, y) ? 0x000000 : 0xFFFFFF);
            ByteArrayOutputStream png = new ByteArrayOutputStream();
            ImageIO.write(image, "png", png);
            return "data:image/png;base64," + Base64.getEncoder().encodeToString(png.toByteArray());
        } catch (Exception ex) {
            return null;
        }
    }

    private static String enc(String s) { return URLEncoder.encode(s, StandardCharsets.UTF_8).replace("+", "%20"); }
}
