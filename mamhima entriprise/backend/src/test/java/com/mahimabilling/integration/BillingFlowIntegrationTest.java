package com.mahimabilling.integration;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

import java.awt.image.BufferedImage;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.math.BigDecimal;
import java.util.concurrent.atomic.AtomicInteger;
import javax.imageio.ImageIO;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ArrayNode;
import com.fasterxml.jackson.databind.node.ObjectNode;
import com.mahimabilling.security.AppUser;
import com.mahimabilling.security.RoleName;
import com.mahimabilling.security.RoleRepository;
import com.mahimabilling.security.UserRepository;
import org.apache.pdfbox.pdmodel.PDDocument;
import org.apache.pdfbox.text.PDFTextStripper;
import org.apache.poi.ss.usermodel.Workbook;
import org.apache.poi.xssf.usermodel.XSSFWorkbook;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;

@SpringBootTest
@AutoConfigureMockMvc
class BillingFlowIntegrationTest {
    private static final String PASSWORD = "a-very-secure-test-password";
    private static final AtomicInteger SEQ = new AtomicInteger();

    @Autowired MockMvc mvc;
    @Autowired ObjectMapper json;
    @Autowired UserRepository users;
    @Autowired RoleRepository roles;
    @Autowired PasswordEncoder passwords;

    // ---------- helpers ----------

    private String login(String username, RoleName role) throws Exception {
        if (users.findByUsernameIgnoreCase(username).isEmpty()) {
            AppUser u = new AppUser();
            u.setUsername(username);
            u.setFullName(username);
            u.setPasswordHash(passwords.encode(PASSWORD));
            u.setRole(roles.findByName(role).orElseThrow());
            users.save(u);
        }
        String body = mvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON)
                .content("{\"username\":\"" + username + "\",\"password\":\"" + PASSWORD + "\"}"))
            .andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
        return json.readTree(body).get("token").asText();
    }

    private String admin() throws Exception { return login("it-admin", RoleName.ADMIN); }
    private String accountant() throws Exception { return login("it-accountant", RoleName.ACCOUNTANT); }
    private String viewer() throws Exception { return login("it-viewer", RoleName.VIEWER); }

    private MockHttpServletRequestBuilder auth(MockHttpServletRequestBuilder b, String token) {
        return b.header("Authorization", "Bearer " + token);
    }

    private JsonNode call(MockHttpServletRequestBuilder b, String token, Object body, int expected) throws Exception {
        b = auth(b, token);
        if (body != null) b = b.contentType(MediaType.APPLICATION_JSON).content(body instanceof String s ? s : json.writeValueAsString(body));
        MvcResult r = mvc.perform(b).andExpect(status().is(expected)).andReturn();
        String content = r.getResponse().getContentAsString();
        return content.isBlank() ? null : json.readTree(content);
    }

    private JsonNode createCompany(String token) throws Exception {
        ObjectNode c = json.createObjectNode();
        c.put("companyName", "M/S. MAHIMA ENTERPRISES").put("gstin", "21AABFE5449G1ZS").put("pan", "AABFE5449G")
            .put("address", "AT-BANPARIA, N.H-5, BALASORE, ODISHA, PIN-756056").put("state", "Odisha").put("stateCode", "21")
            .put("mobile", "9999999999").put("bankName", "PANJAB NATIONAL BANK").put("branchName", "BALASORE")
            .put("accountNumber", "0247250311844").put("ifscCode", "PUNB0024720").put("upiId", "mahima@pnb")
            .put("terms", "1. Goods once sold will not be taken back.\n2. Subject to BALASORE jurisdiction.").put("active", true);
        return call(post("/api/companies"), token, c, 201);
    }

    private JsonNode createCustomer(String token) throws Exception {
        int n = SEQ.incrementAndGet();
        ObjectNode c = json.createObjectNode();
        c.put("customerName", "Krishna & Sons <Traders> " + n).put("companyName", "M/S.KRISHNA ENTERPRISES").put("customerCode", "CUST-" + n + "-" + System.nanoTime())
            .put("gstNumber", "21ATPPD9259G1ZJ").put("panNumber", "ATPPD9259G").put("mobileNumber", "9876543210")
            .put("creditLimit", 100000).put("creditDays", 30).put("openingBalance", 0);
        c.putObject("billingAddress").put("line", "Plot No-1798, Tahasil-Bahanaga").put("city", "Baleswar").put("district", "Balasore")
            .put("state", "Odisha").put("pinCode", "756044");
        c.putObject("shippingAddress").put("line", "Mouza-Paikasta").put("city", "Baleswar").put("district", "Balasore")
            .put("state", "Odisha").put("pinCode", "756044");
        return call(post("/api/customers"), token, c, 201);
    }

    private ObjectNode invoiceBody(JsonNode company, JsonNode customer, String date, String place, String qty, String rate, String vehicle) {
        ObjectNode i = json.createObjectNode();
        i.put("companyId", company.get("id").asLong()).put("customerId", customer.get("id").asLong()).put("invoiceDate", date)
            .put("dueDate", date).put("placeOfSupply", place).put("reverseCharge", false).put("vehicleNumber", vehicle)
            .put("poNumber", "PO-1").put("challanNumber", "CH-1");
        i.putObject("billTo").put("name", customer.get("customerName").asText()).put("gstin", "21ATPPD9259G1ZJ").put("address", "Baleswar");
        i.putObject("shipTo").put("name", customer.get("customerName").asText()).put("gstin", "21ATPPD9259G1ZJ").put("address", "Paikasta");
        ArrayNode items = i.putArray("items");
        items.addObject().put("description", "ALUMINIUM UTENSILS").put("hsnSac", "7615").put("quantity", new BigDecimal(qty))
            .put("unit", "Kgs.").put("rate", new BigDecimal(rate)).put("discountPercent", 0).put("gstRate", 5);
        return i;
    }

    private JsonNode createInvoice(String token, ObjectNode body) throws Exception { return call(post("/api/invoices"), token, body, 201); }

    private byte[] receiptPdf(String token, long paymentId, int expected) throws Exception {
        MvcResult r = mvc.perform(auth(get("/api/payments/" + paymentId + "/receipt/pdf"), token))
            .andExpect(status().is(expected))
            .andReturn();
        byte[] pdf = r.getResponse().getContentAsByteArray();
        if (expected == 200) {
            assertThat(pdf).startsWith("%PDF".getBytes(java.nio.charset.StandardCharsets.US_ASCII));
            assertThat(pdf.length).isGreaterThan(100);
        }
        return pdf;
    }

    private String pdfText(byte[] pdf) throws Exception {
        try (PDDocument document = PDDocument.load(pdf)) {
            return new PDFTextStripper().getText(document);
        }
    }

    private ObjectNode payment(String date, String amount, String mode, String utr, String cheque) {
        ObjectNode p = json.createObjectNode();
        p.put("paymentDate", date).put("amount", new BigDecimal(amount)).put("mode", mode);
        if (utr != null) p.put("utrNumber", utr);
        if (cheque != null) p.put("chequeNumber", cheque);
        return p;
    }

    // ---------- tests ----------

    @Test
    void authenticationAndRoleRules() throws Exception {
        mvc.perform(get("/api/customers")).andExpect(status().isUnauthorized());
        mvc.perform(get("/api/dashboard")).andExpect(status().isUnauthorized());
        String viewer = viewer();
        call(get("/api/customers"), viewer, null, 403);
        call(get("/api/products"), viewer, null, 403);
        call(get("/api/users"), viewer, null, 403);
        call(get("/api/audit-logs"), accountant(), null, 403);
        call(get("/api/dashboard"), viewer, null, 200);
        call(get("/api/reports/sales"), viewer, null, 200);
        call(get("/api/companies"), viewer, null, 200);
        call(post("/api/invoices"), viewer, "{}", 403);
        call(post("/api/companies"), accountant(), "{}", 403);
    }

    @Test
    void invoiceNumbersFollowFinancialYearAndCompany() throws Exception {
        String acc = accountant();
        JsonNode company = createCompany(admin());
        JsonNode customer = createCustomer(acc);

        JsonNode a = createInvoice(acc, invoiceBody(company, customer, "2026-03-31", "Odisha (21)", "88.000", "350", "od01as5278"));
        JsonNode b = createInvoice(acc, invoiceBody(company, customer, "2026-04-01", "Odisha (21)", "130", "350", "OD01AS5278"));
        JsonNode c = createInvoice(acc, invoiceBody(company, customer, "2026-04-02", "Odisha (21)", "1", "100", null));

        assertThat(a.get("invoiceNumber").asText()).isEqualTo("INV-2025-000001");
        assertThat(a.get("financialYear").asText()).isEqualTo("2025-26");
        assertThat(b.get("invoiceNumber").asText()).isEqualTo("INV-2026-000001");
        assertThat(c.get("invoiceNumber").asText()).isEqualTo("INV-2026-000002");

        assertThat(a.get("vehicleNumber").asText()).isEqualTo("OD01AS5278");
        assertThat(a.get("interState").asBoolean()).isFalse();
        assertThat(a.get("totalTaxable").decimalValue()).isEqualByComparingTo("30800.00");
        assertThat(a.get("totalCgst").decimalValue()).isEqualByComparingTo("770.00");
        assertThat(a.get("totalSgst").decimalValue()).isEqualByComparingTo("770.00");
        assertThat(a.get("grandTotal").decimalValue()).isEqualByComparingTo("32340.00");
        assertThat(a.get("amountInWords").asText()).isEqualTo("Thirty Two Thousand Three Hundred Forty Only");
        assertThat(b.get("grandTotal").decimalValue()).isEqualByComparingTo("47775.00");
        assertThat(b.get("status").asText()).isEqualTo("PENDING");
        assertThat(b.get("taxSummary")).hasSize(1);
    }

    @Test
    void interStateSupplyUsesIgst() throws Exception {
        String acc = accountant();
        JsonNode company = createCompany(admin());
        JsonNode customer = createCustomer(acc);
        JsonNode inv = createInvoice(acc, invoiceBody(company, customer, "2026-05-10", "Karnataka (29)", "10", "100", "KA01AB1234"));
        assertThat(inv.get("interState").asBoolean()).isTrue();
        assertThat(inv.get("totalIgst").decimalValue()).isEqualByComparingTo("50.00");
        assertThat(inv.get("totalCgst").decimalValue()).isEqualByComparingTo("0");
        assertThat(inv.get("grandTotal").decimalValue()).isEqualByComparingTo("1050.00");
    }

    @Test
    void invoiceValidationAndEditRules() throws Exception {
        String acc = accountant();
        JsonNode company = createCompany(admin());
        JsonNode customer = createCustomer(acc);

        ObjectNode bad = invoiceBody(company, customer, "2026-05-10", "Odisha", "0", "100", null);
        JsonNode err = call(post("/api/invoices"), acc, bad, 400);
        assertThat(err.get("fieldErrors").has("placeOfSupply")).isTrue();
        assertThat(err.get("fieldErrors").has("items[0].quantity")).isTrue();

        ObjectNode future = invoiceBody(company, customer, "2999-01-01", "Odisha (21)", "1", "100", null);
        assertThat(call(post("/api/invoices"), acc, future, 400).get("message").asText()).contains("future");

        JsonNode inv = createInvoice(acc, invoiceBody(company, customer, "2026-05-10", "Odisha (21)", "10", "100", null));
        long id = inv.get("id").asLong();
        ObjectNode edit = invoiceBody(company, customer, "2026-05-10", "Odisha (21)", "20", "100", null);
        JsonNode updated = call(put("/api/invoices/" + id), acc, edit, 200);
        assertThat(updated.get("invoiceNumber").asText()).isEqualTo(inv.get("invoiceNumber").asText());
        assertThat(updated.get("grandTotal").decimalValue()).isEqualByComparingTo("2100.00");

        ObjectNode otherYear = invoiceBody(company, customer, "2026-03-01", "Odisha (21)", "20", "100", null);
        assertThat(call(put("/api/invoices/" + id), acc, otherYear, 400).get("message").asText()).contains("financial year");

        call(post("/api/invoices/" + id + "/cancel"), acc, null, 403);
        JsonNode cancelled = call(post("/api/invoices/" + id + "/cancel"), admin(), null, 200);
        assertThat(cancelled.get("status").asText()).isEqualTo("CANCELLED");
        call(put("/api/invoices/" + id), acc, edit, 400);
    }

    @Test
    void paymentsTrackStatusAndEnforceRules() throws Exception {
        String acc = accountant();
        JsonNode company = createCompany(admin());
        JsonNode customer = createCustomer(acc);
        JsonNode inv = createInvoice(acc, invoiceBody(company, customer, "2026-05-10", "Odisha (21)", "130", "350", null)); // 47,775
        long id = inv.get("id").asLong();

        assertThat(call(post("/api/invoices/" + id + "/payments"), acc, payment("2026-05-11", "10000", "NEFT", null, null), 400)
            .get("message").asText()).contains("UTR");
        assertThat(call(post("/api/invoices/" + id + "/payments"), acc, payment("2026-05-11", "10000", "CHEQUE", null, null), 400)
            .get("message").asText()).contains("Cheque");
        assertThat(call(post("/api/invoices/" + id + "/payments"), acc, payment("2026-05-11", "50000", "CASH", null, null), 400)
            .get("message").asText()).contains("exceeds");
        call(post("/api/invoices/" + id + "/payments"), acc, payment("2026-05-01", "100", "CASH", null, null), 400);
        call(post("/api/invoices/" + id + "/payments"), viewer(), payment("2026-05-11", "100", "CASH", null, null), 403);

        JsonNode first = call(post("/api/invoices/" + id + "/payments"), acc, payment("2026-05-11", "10000", "UPI", "UTR123456", null), 201);
        assertThat(first.get("balanceAfter").decimalValue()).isEqualByComparingTo("37775.00");
        assertThat(call(get("/api/invoices/" + id), acc, null, 200).get("status").asText()).isEqualTo("PARTIAL_PAID");

        assertThat(call(put("/api/invoices/" + id), acc, invoiceBody(company, customer, "2026-05-10", "Odisha (21)", "1", "1", null), 400)
            .get("message").asText()).contains("payments");

        JsonNode second = call(post("/api/invoices/" + id + "/payments"), acc, payment("2026-05-12", "37775", "CHEQUE", null, "000123"), 201);
        assertThat(second.get("balanceAfter").decimalValue()).isEqualByComparingTo("0");
        byte[] firstReceipt = receiptPdf(admin(), first.get("id").asLong(), 200);
        byte[] repeatedFirstReceipt = receiptPdf(accountant(), first.get("id").asLong(), 200);
        byte[] secondReceipt = receiptPdf(viewer(), second.get("id").asLong(), 200);
        String firstText = pdfText(firstReceipt);
        String repeatedText = pdfText(repeatedFirstReceipt);
        String secondText = pdfText(secondReceipt);
        assertThat(firstText).contains("PAYMENT RECEIPT", inv.get("invoiceNumber").asText(), "UTR123456", "37,775.00");
        assertThat(secondText).contains("000123", "0.00");
        assertThat(repeatedText).contains("PAYMENT RECEIPT");
        assertThat(repeatedText.substring(repeatedText.indexOf("RCPT-"), repeatedText.indexOf("RCPT-") + 100))
            .isEqualTo(firstText.substring(firstText.indexOf("RCPT-"), firstText.indexOf("RCPT-") + 100));
        mvc.perform(get("/api/payments/" + first.get("id").asLong() + "/receipt/pdf"))
            .andExpect(status().isUnauthorized());
        call(get("/api/payments/999999999/receipt/pdf"), admin(), null, 404);
        JsonNode receiptAudit = call(get("/api/audit-logs").param("q", "PAYMENT_RECEIPT_PDF"), admin(), null, 200);
        assertThat(receiptAudit.get("totalElements").asLong()).isGreaterThan(0);
        JsonNode paid = call(get("/api/invoices/" + id), acc, null, 200);
        assertThat(paid.get("status").asText()).isEqualTo("PAID");
        assertThat(paid.get("payments")).hasSize(2);
        assertThat(paid.get("balanceAmount").decimalValue()).isEqualByComparingTo("0");
        call(post("/api/invoices/" + id + "/payments"), acc, payment("2026-05-13", "1", "CASH", null, null), 400);

        call(delete("/api/payments/" + first.get("id").asLong()), acc, null, 204);
        JsonNode after = call(get("/api/invoices/" + id), acc, null, 200);
        assertThat(after.get("status").asText()).isEqualTo("PARTIAL_PAID");
        assertThat(after.get("amountPaid").decimalValue()).isEqualByComparingTo("37775.00");
        assertThat(after.get("payments").get(0).get("balanceAfter").decimalValue()).isEqualByComparingTo("10000.00");

        JsonNode dashboard = call(get("/api/dashboard"), acc, null, 200);
        assertThat(dashboard.get("totalRevenue").decimalValue()).isGreaterThanOrEqualTo(new BigDecimal("47775"));
        assertThat(dashboard.get("monthlyRevenueTrend")).hasSize(12);
        assertThat(dashboard.get("paymentStatusTrend")).hasSize(12);
        assertThat(dashboard.get("customerRevenueTrend")).isNotNull();
    }

    @Test
    void searchFiltersInvoices() throws Exception {
        String acc = accountant();
        JsonNode company = createCompany(admin());
        JsonNode customer = createCustomer(acc);
        String vehicle = "ZZ99ZZ" + (1000 + SEQ.incrementAndGet());
        createInvoice(acc, invoiceBody(company, customer, "2026-06-10", "Odisha (21)", "1", "100", vehicle));

        JsonNode byVehicle = call(get("/api/invoices").param("vehicleNumber", vehicle.toLowerCase()), viewer(), null, 200);
        assertThat(byVehicle.get("content")).hasSize(1);
        assertThat(byVehicle.get("content").get(0).get("vehicleNumber").asText()).isEqualTo(vehicle);

        JsonNode byGst = call(get("/api/invoices").param("gstNumber", "21atppd").param("from", "2026-06-10").param("to", "2026-06-10")
            .param("status", "PENDING").param("companyId", company.get("id").asText()), viewer(), null, 200);
        assertThat(byGst.get("content")).hasSize(1);
        assertThat(call(get("/api/invoices").param("customerName", "krishna & sons <traders>").param("status", "PAID"), viewer(), null, 200)
            .get("content")).isEmpty();
        call(get("/api/invoices").param("status", "NOPE"), viewer(), null, 400);
        // LIKE wildcards in user input must be matched literally
        assertThat(call(get("/api/invoices").param("invoiceNumber", "%"), viewer(), null, 200).get("content")).isEmpty();
    }

    @Test
    void pdfAndReportExports() throws Exception {
        String acc = accountant();
        JsonNode company = createCompany(admin());
        JsonNode customer = createCustomer(acc);
        JsonNode inv = createInvoice(acc, invoiceBody(company, customer, "2026-07-15", "Odisha (21)", "88", "350", "OD01AS5278"));
        long id = inv.get("id").asLong();
        call(post("/api/invoices/" + id + "/payments"), acc, payment("2026-07-16", "1000", "CASH", null, null), 201);

        byte[] pdf = mvc.perform(auth(get("/api/invoices/" + id + "/pdf").param("copy", "DUPLICATE"), viewer()))
            .andExpect(status().isOk()).andExpect(content().contentType(MediaType.APPLICATION_PDF)).andReturn().getResponse().getContentAsByteArray();
        assertThat(new String(pdf, 0, 4)).isEqualTo("%PDF");
        try (PDDocument doc = PDDocument.load(pdf)) {
            String text = new PDFTextStripper().getText(doc);
            assertThat(text).contains(inv.get("invoiceNumber").asText()).contains("TAX INVOICE").contains("Duplicate Copy")
                .contains("DUPLICATE COPY").contains("Krishna & Sons <Traders>").contains("32,340.00")
                .contains("Thirty Two Thousand Three Hundred Forty Only").contains("PUNB0024720").contains("Receiver's Signature")
                .contains("Authorised Signatory").contains("OD01AS5278");
        }
        mvc.perform(auth(get("/api/invoices/" + id + "/pdf").param("copy", "BOGUS"), viewer())).andExpect(status().isBadRequest());

        for (String type : new String[] {"sales", "customer-revenue", "outstanding", "gst", "invoice-register", "payment-register"}) {
            JsonNode table = call(get("/api/reports/" + type).param("from", "2026-07-01").param("to", "2026-07-31"), viewer(), null, 200);
            assertThat(table.get("columns")).isNotEmpty();
            assertThat(table.get("title").asText()).isNotBlank();
        }
        JsonNode sales = call(get("/api/reports/sales").param("from", "2026-07-01").param("to", "2026-07-31").param("period", "DAILY"), viewer(), null, 200);
        assertThat(sales.get("rows").size()).isGreaterThanOrEqualTo(1);
        assertThat(sales.get("totals").get("total").decimalValue()).isGreaterThanOrEqualTo(new BigDecimal("32340"));
        assertThat(call(get("/api/reports/payment-register").param("from", "2026-07-01").param("to", "2026-07-31"), viewer(), null, 200)
            .get("totals").get("amount").decimalValue()).isGreaterThanOrEqualTo(new BigDecimal("1000"));
        call(get("/api/reports/nonsense"), viewer(), null, 404);
        call(get("/api/reports/sales").param("from", "2026-08-01").param("to", "2026-07-01"), viewer(), null, 400);

        byte[] xlsx = mvc.perform(auth(get("/api/reports/sales/export").param("format", "xlsx").param("from", "2026-07-01").param("to", "2026-07-31"), viewer()))
            .andExpect(status().isOk()).andReturn().getResponse().getContentAsByteArray();
        try (Workbook wb = new XSSFWorkbook(new ByteArrayInputStream(xlsx))) {
            assertThat(wb.getSheetAt(0).getRow(0).getCell(0).getStringCellValue()).startsWith("Sales Report");
            assertThat(wb.getSheetAt(0).getRow(3).getCell(0).getStringCellValue()).isEqualTo("Period");
        }
        for (String type : new String[] {"sales", "payment-register", "gst", "outstanding"}) {
            byte[] reportPdf = mvc.perform(auth(get("/api/reports/" + type + "/export").param("format", "pdf"), viewer()))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsByteArray();
            assertThat(new String(reportPdf, 0, 4)).isEqualTo("%PDF");
        }
        mvc.perform(auth(get("/api/reports/sales/export").param("format", "csv"), viewer())).andExpect(status().isBadRequest());
    }

    @Test
    void customerRulesAndProfile() throws Exception {
        String acc = accountant();
        ObjectNode invalid = json.createObjectNode();
        invalid.put("customerName", "").put("customerCode", "X").put("gstNumber", "BAD").put("mobileNumber", "123")
            .put("creditLimit", -1).put("creditDays", 0).put("openingBalance", 0);
        JsonNode err = call(post("/api/customers"), acc, invalid, 400);
        assertThat(err.get("fieldErrors").has("customerName")).isTrue();
        assertThat(err.get("fieldErrors").has("gstNumber")).isTrue();
        assertThat(err.get("fieldErrors").has("mobileNumber")).isTrue();
        assertThat(err.get("fieldErrors").has("creditLimit")).isTrue();

        JsonNode customer = createCustomer(acc);
        ObjectNode duplicate = (ObjectNode) customer.deepCopy();
        duplicate.remove("id");
        call(post("/api/customers"), acc, duplicate, 409);

        ((ObjectNode) customer).put("gstNumber", "21atppd9259g1zj");
        JsonNode updated = call(put("/api/customers/" + customer.get("id").asLong()), acc, customer, 200);
        assertThat(updated.get("gstNumber").asText()).isEqualTo("21ATPPD9259G1ZJ");
        assertThat(updated.get("billingAddress").get("city").asText()).isEqualTo("Baleswar");

        JsonNode company = createCompany(admin());
        createInvoice(acc, invoiceBody(company, customer, "2026-05-10", "Odisha (21)", "10", "100", null));
        JsonNode profile = call(get("/api/customers/" + customer.get("id").asLong() + "/profile"), acc, null, 200);
        assertThat(profile.get("invoiceCount").asInt()).isEqualTo(1);
        assertThat(profile.get("outstanding").decimalValue()).isEqualByComparingTo("1050.00");
        assertThat(profile.get("recentInvoices")).hasSize(1);
        call(delete("/api/customers/" + customer.get("id").asLong()), acc, null, 409);

        JsonNode found = call(get("/api/customers").param("q", customer.get("customerCode").asText()), acc, null, 200);
        assertThat(found.get("content")).hasSize(1);
    }

    @Test
    void productCrud() throws Exception {
        String acc = accountant();
        String code = "P-" + System.nanoTime();
        ObjectNode p = json.createObjectNode();
        p.put("productName", "Aluminium Utensils").put("productCode", code).put("hsnSacCode", "7615").put("unit", "Kgs.")
            .put("gstRate", 5).put("defaultRate", 350).put("description", "Kitchenware");
        JsonNode created = call(post("/api/products"), acc, p, 201);
        call(post("/api/products"), acc, p, 409);
        p.put("defaultRate", 360);
        assertThat(call(put("/api/products/" + created.get("id").asLong()), acc, p, 200).get("defaultRate").decimalValue()).isEqualByComparingTo("360");
        assertThat(call(get("/api/products").param("q", "aluminium"), acc, null, 200).get("content")).isNotEmpty();
        p.put("gstRate", 150);
        call(post("/api/products"), acc, p, 400);
        call(delete("/api/products/" + created.get("id").asLong()), acc, null, 204);
        call(get("/api/products/" + created.get("id").asLong()), acc, null, 404);
    }

    @Test
    void companyImagesAreValidatedByContent() throws Exception {
        String adm = admin();
        JsonNode company = createCompany(adm);
        long id = company.get("id").asLong();
        BufferedImage image = new BufferedImage(10, 10, BufferedImage.TYPE_INT_RGB);
        ByteArrayOutputStream png = new ByteArrayOutputStream();
        ImageIO.write(image, "png", png);

        MvcResult ok = mvc.perform(multipart("/api/companies/" + id + "/logo")
            .file(new MockMultipartFile("file", "logo.png", "image/png", png.toByteArray())).header("Authorization", "Bearer " + adm))
            .andExpect(status().isOk()).andReturn();
        assertThat(json.readTree(ok.getResponse().getContentAsString()).get("logoDataUrl").asText()).startsWith("data:image/png;base64,");

        mvc.perform(multipart("/api/companies/" + id + "/signature")
            .file(new MockMultipartFile("file", "sig.png", "image/png", "<svg onload=alert(1)/>".getBytes())).header("Authorization", "Bearer " + adm))
            .andExpect(status().isBadRequest());
        mvc.perform(multipart("/api/companies/" + id + "/logo")
            .file(new MockMultipartFile("file", "logo.png", "image/png", png.toByteArray())).header("Authorization", "Bearer " + accountant()))
            .andExpect(status().isForbidden());
        assertThat(call(delete("/api/companies/" + id + "/logo"), adm, null, 200).get("logoDataUrl").isNull()).isTrue();

        ObjectNode bad = json.createObjectNode();
        bad.put("companyName", "X").put("gstin", "123").put("address", "A").put("state", "Odisha").put("stateCode", "ab");
        JsonNode err = call(post("/api/companies"), adm, bad, 400);
        assertThat(err.get("fieldErrors").has("gstin")).isTrue();
        assertThat(err.get("fieldErrors").has("stateCode")).isTrue();
    }

    @Test
    void userManagementPasswordsAndSessions() throws Exception {
        String adm = admin();
        String username = "it-managed-" + SEQ.incrementAndGet();
        ObjectNode create = json.createObjectNode();
        create.put("username", username).put("fullName", "Managed User").put("password", "short").put("role", "VIEWER");
        call(post("/api/users"), adm, create, 400);
        create.put("password", PASSWORD);
        JsonNode user = call(post("/api/users"), adm, create, 201);
        call(post("/api/users"), adm, create, 409);
        assertThat(user.has("passwordHash")).isFalse();

        String token = json.readTree(mvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON)
            .content("{\"username\":\"" + username + "\",\"password\":\"" + PASSWORD + "\"}")).andExpect(status().isOk()).andReturn()
            .getResponse().getContentAsString()).get("token").asText();
        call(get("/api/dashboard"), token, null, 200);

        mvc.perform(post("/api/auth/forgot-password").contentType(MediaType.APPLICATION_JSON).content("{\"username\":\"" + username + "\"}"))
            .andExpect(status().isAccepted());
        mvc.perform(post("/api/auth/forgot-password").contentType(MediaType.APPLICATION_JSON).content("{\"username\":\"nobody-here\"}"))
            .andExpect(status().isAccepted());
        boolean flagged = false;
        for (JsonNode u : call(get("/api/users"), adm, null, 200)) if (u.get("username").asText().equals(username)) flagged = u.get("passwordResetRequested").asBoolean();
        assertThat(flagged).isTrue();

        String newPassword = "another-very-secure-pass";
        call(post("/api/users/" + user.get("id").asLong() + "/reset-password"), adm, "{\"newPassword\":\"" + newPassword + "\"}", 204);
        call(get("/api/dashboard"), token, null, 401); // old token revoked by reset

        mvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON)
            .content("{\"username\":\"" + username + "\",\"password\":\"" + PASSWORD + "\"}")).andExpect(status().isUnauthorized());
        String fresh = json.readTree(mvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON)
            .content("{\"username\":\"" + username + "\",\"password\":\"" + newPassword + "\"}")).andExpect(status().isOk()).andReturn()
            .getResponse().getContentAsString()).get("token").asText();

        call(post("/api/auth/change-password"), fresh, "{\"currentPassword\":\"wrong\",\"newPassword\":\"" + PASSWORD + "\"}", 400);
        call(post("/api/auth/change-password"), fresh, "{\"currentPassword\":\"" + newPassword + "\",\"newPassword\":\"" + PASSWORD + "\"}", 204);
        call(get("/api/auth/me"), fresh, null, 401);

        String again = login(username, RoleName.VIEWER);
        call(post("/api/auth/logout"), again, null, 204);
        call(get("/api/auth/me"), again, null, 401);

        call(put("/api/users/" + user.get("id").asLong()), adm,
            "{\"fullName\":\"Managed User\",\"role\":\"VIEWER\",\"enabled\":false}", 200);
        mvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON)
            .content("{\"username\":\"" + username + "\",\"password\":\"" + PASSWORD + "\"}")).andExpect(status().isUnauthorized());

        JsonNode audit = call(get("/api/audit-logs").param("q", username), adm, null, 200);
        assertThat(audit.get("totalElements").asLong()).isGreaterThan(0);
    }

    @Test
    void repeatedFailedLoginsAreThrottled() throws Exception {
        String username = "it-throttle-" + SEQ.incrementAndGet();
        for (int i = 0; i < 5; i++) {
            mvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON)
                .content("{\"username\":\"" + username + "\",\"password\":\"wrong-password-" + i + "\"}")).andExpect(status().isUnauthorized());
        }
        mvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON)
            .content("{\"username\":\"" + username + "\",\"password\":\"whatever\"}")).andExpect(status().isTooManyRequests());
    }
}
