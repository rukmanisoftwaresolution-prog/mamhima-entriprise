package com.mahimabilling.report;

import java.math.BigDecimal;
import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.time.temporal.TemporalAdjusters;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.TreeMap;
import com.mahimabilling.common.ApiException;
import com.mahimabilling.common.BusinessTime;
import com.mahimabilling.invoice.FinancialYear;
import com.mahimabilling.invoice.Invoice;
import com.mahimabilling.invoice.InvoiceItem;
import com.mahimabilling.invoice.InvoiceRepository;
import com.mahimabilling.invoice.InvoiceStatus;
import com.mahimabilling.invoice.Payment;
import com.mahimabilling.invoice.PaymentRepository;
import com.mahimabilling.report.ReportTable.Column;
import com.mahimabilling.report.ReportTable.ColumnType;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class ReportService {
    public enum Type {
        SALES("sales"), CUSTOMER_REVENUE("customer-revenue"), OUTSTANDING("outstanding"), GST("gst"),
        INVOICE_REGISTER("invoice-register"), PAYMENT_REGISTER("payment-register");

        public final String slug;
        Type(String slug) { this.slug = slug; }

        public static Type of(String slug) {
            for (Type t : values()) if (t.slug.equals(slug)) return t;
            throw ApiException.notFound("Report");
        }
    }

    public enum Period { DAILY, WEEKLY, MONTHLY, YEARLY }

    public record Filter(LocalDate from, LocalDate to, Period period, Long customerId, InvoiceStatus status) {}

    private static final DateTimeFormatter MONTH = DateTimeFormatter.ofPattern("MMM yyyy");

    private final InvoiceRepository invoices;
    private final PaymentRepository payments;

    public ReportService(InvoiceRepository invoices, PaymentRepository payments) { this.invoices = invoices; this.payments = payments; }

    @Transactional(readOnly = true)
    public ReportTable build(Type type, Filter raw) {
        LocalDate today = BusinessTime.today();
        int fy = FinancialYear.startYear(today);
        LocalDate from = raw.from() != null ? raw.from() : FinancialYear.start(fy);
        LocalDate to = raw.to() != null ? raw.to() : FinancialYear.end(fy);
        if (to.isBefore(from)) throw ApiException.badRequest("The end date cannot be before the start date");
        if (from.plusYears(5).isBefore(to)) throw ApiException.badRequest("The date range cannot exceed 5 years");
        Filter f = new Filter(from, to, raw.period() == null ? Period.MONTHLY : raw.period(), raw.customerId(), raw.status());
        return switch (type) {
            case SALES -> sales(f);
            case CUSTOMER_REVENUE -> customerRevenue(f);
            case OUTSTANDING -> outstanding(f, today);
            case GST -> gst(f);
            case INVOICE_REGISTER -> invoiceRegister(f);
            case PAYMENT_REGISTER -> paymentRegister(f);
        };
    }

    private ReportTable sales(Filter f) {
        Map<String, Object[]> groups = new TreeMap<>(); // sortKey -> {label, count, taxable, cgst, sgst, igst, total, paid}
        for (Invoice i : active(f)) {
            String[] key = periodKey(i.getInvoiceDate(), f.period());
            Object[] g = groups.computeIfAbsent(key[0], k -> new Object[] {key[1], 0L, zero(), zero(), zero(), zero(), zero(), zero()});
            g[1] = (Long) g[1] + 1;
            g[2] = add(g[2], i.getTotalTaxable()); g[3] = add(g[3], i.getTotalCgst()); g[4] = add(g[4], i.getTotalSgst());
            g[5] = add(g[5], i.getTotalIgst()); g[6] = add(g[6], i.getGrandTotal()); g[7] = add(g[7], i.getAmountPaid());
        }
        List<Column> cols = List.of(col("period", "Period", ColumnType.text), col("invoices", "Invoices", ColumnType.number),
            col("taxable", "Taxable Amount", ColumnType.money), col("cgst", "CGST", ColumnType.money), col("sgst", "SGST", ColumnType.money),
            col("igst", "IGST", ColumnType.money), col("total", "Invoice Total", ColumnType.money), col("received", "Received", ColumnType.money),
            col("balance", "Balance", ColumnType.money));
        List<Map<String, Object>> rows = new ArrayList<>();
        groups.values().forEach(g -> rows.add(row("period", g[0], "invoices", g[1], "taxable", g[2], "cgst", g[3], "sgst", g[4], "igst", g[5],
            "total", g[6], "received", g[7], "balance", ((BigDecimal) g[6]).subtract((BigDecimal) g[7]))));
        return table("Sales Report (" + f.period().name().toLowerCase() + ")", cols, rows, "period", "invoices", "taxable", "cgst", "sgst", "igst", "total", "received", "balance");
    }

    private ReportTable customerRevenue(Filter f) {
        Map<Long, Object[]> groups = new LinkedHashMap<>(); // name, count, taxable, tax, total, paid
        for (Invoice i : active(f)) {
            Object[] g = groups.computeIfAbsent(i.getCustomer().getId(), k -> new Object[] {i.getCustomer().getCustomerName(), 0L, zero(), zero(), zero(), zero()});
            g[1] = (Long) g[1] + 1;
            g[2] = add(g[2], i.getTotalTaxable()); g[3] = add(g[3], i.getTotalTax()); g[4] = add(g[4], i.getGrandTotal()); g[5] = add(g[5], i.getAmountPaid());
        }
        List<Column> cols = List.of(col("customer", "Customer", ColumnType.text), col("invoices", "Invoices", ColumnType.number),
            col("taxable", "Taxable Amount", ColumnType.money), col("tax", "GST", ColumnType.money), col("revenue", "Revenue", ColumnType.money),
            col("received", "Received", ColumnType.money), col("outstanding", "Outstanding", ColumnType.money));
        List<Map<String, Object>> rows = new ArrayList<>();
        groups.values().stream().sorted((a, b) -> ((BigDecimal) b[4]).compareTo((BigDecimal) a[4]))
            .forEach(g -> rows.add(row("customer", g[0], "invoices", g[1], "taxable", g[2], "tax", g[3], "revenue", g[4], "received", g[5],
                "outstanding", ((BigDecimal) g[4]).subtract((BigDecimal) g[5]))));
        return table("Customer Wise Revenue", cols, rows, "customer", "invoices", "taxable", "tax", "revenue", "received", "outstanding");
    }

    private ReportTable outstanding(Filter f, LocalDate today) {
        List<Column> cols = List.of(col("invoiceNumber", "Invoice No.", ColumnType.text), col("invoiceDate", "Invoice Date", ColumnType.date),
            col("dueDate", "Due Date", ColumnType.date), col("customer", "Customer", ColumnType.text), col("total", "Invoice Total", ColumnType.money),
            col("received", "Received", ColumnType.money), col("balance", "Balance", ColumnType.money), col("overdueDays", "Days Overdue", ColumnType.number),
            col("status", "Status", ColumnType.text));
        List<Map<String, Object>> rows = new ArrayList<>();
        for (Invoice i : invoices.findOutstanding()) {
            if (f.customerId() != null && !f.customerId().equals(i.getCustomer().getId())) continue;
            long overdue = i.getDueDate() != null && i.getDueDate().isBefore(today) ? java.time.temporal.ChronoUnit.DAYS.between(i.getDueDate(), today) : 0;
            rows.add(row("invoiceNumber", i.getInvoiceNumber(), "invoiceDate", i.getInvoiceDate(), "dueDate", i.getDueDate(), "customer", i.getBillTo().getName(),
                "total", i.getGrandTotal(), "received", i.getAmountPaid(), "balance", i.getBalanceAmount(), "overdueDays", overdue, "status", i.getStatus().name()));
        }
        return table("Outstanding Report as on " + com.mahimabilling.common.Formats.date(today), cols, rows, "invoiceNumber", "total", "received", "balance");
    }

    private ReportTable gst(Filter f) {
        Map<BigDecimal, BigDecimal[]> byRate = new TreeMap<>(); // taxable, cgst, sgst, igst
        for (Invoice i : active(f)) {
            for (InvoiceItem it : i.getItems()) {
                BigDecimal[] g = byRate.computeIfAbsent(it.getGstRate().setScale(2), k -> new BigDecimal[] {zero(), zero(), zero(), zero()});
                g[0] = g[0].add(it.getTaxableAmount()); g[1] = g[1].add(it.getCgstAmount()); g[2] = g[2].add(it.getSgstAmount()); g[3] = g[3].add(it.getIgstAmount());
            }
        }
        List<Column> cols = List.of(col("rate", "GST Rate (%)", ColumnType.text), col("taxable", "Taxable Value", ColumnType.money),
            col("cgst", "CGST", ColumnType.money), col("sgst", "SGST", ColumnType.money), col("igst", "IGST", ColumnType.money),
            col("totalTax", "Total Tax", ColumnType.money));
        List<Map<String, Object>> rows = new ArrayList<>();
        byRate.forEach((rate, g) -> rows.add(row("rate", com.mahimabilling.common.Formats.percent(rate) + "%", "taxable", g[0], "cgst", g[1], "sgst", g[2],
            "igst", g[3], "totalTax", g[1].add(g[2]).add(g[3]))));
        return table("GST Summary", cols, rows, "rate", "taxable", "cgst", "sgst", "igst", "totalTax");
    }

    private ReportTable invoiceRegister(Filter f) {
        List<Column> cols = List.of(col("invoiceNumber", "Invoice No.", ColumnType.text), col("invoiceDate", "Date", ColumnType.date),
            col("customer", "Customer", ColumnType.text), col("gstin", "GSTIN", ColumnType.text), col("placeOfSupply", "Place of Supply", ColumnType.text),
            col("taxable", "Taxable", ColumnType.money), col("cgst", "CGST", ColumnType.money), col("sgst", "SGST", ColumnType.money),
            col("igst", "IGST", ColumnType.money), col("roundOff", "Round Off", ColumnType.money), col("total", "Total", ColumnType.money),
            col("status", "Status", ColumnType.text));
        List<Map<String, Object>> rows = new ArrayList<>();
        for (Invoice i : invoices.findAllBetween(f.from(), f.to())) {
            if (f.customerId() != null && !f.customerId().equals(i.getCustomer().getId())) continue;
            if (f.status() != null && f.status() != i.getStatus()) continue;
            boolean cancelled = i.getStatus() == InvoiceStatus.CANCELLED;
            rows.add(row("invoiceNumber", i.getInvoiceNumber(), "invoiceDate", i.getInvoiceDate(), "customer", i.getBillTo().getName(), "gstin", i.getBillTo().getGstin(),
                "placeOfSupply", i.getPlaceOfSupply(), "taxable", cancelled ? zero() : i.getTotalTaxable(), "cgst", cancelled ? zero() : i.getTotalCgst(),
                "sgst", cancelled ? zero() : i.getTotalSgst(), "igst", cancelled ? zero() : i.getTotalIgst(), "roundOff", cancelled ? zero() : i.getRoundOff(),
                "total", cancelled ? zero() : i.getGrandTotal(), "status", i.getStatus().name()));
        }
        return table("Invoice Register", cols, rows, "invoiceNumber", "taxable", "cgst", "sgst", "igst", "roundOff", "total");
    }

    private ReportTable paymentRegister(Filter f) {
        List<Column> cols = List.of(col("paymentDate", "Payment Date", ColumnType.date), col("invoiceNumber", "Invoice No.", ColumnType.text),
            col("customer", "Customer", ColumnType.text), col("mode", "Mode", ColumnType.text), col("utr", "UTR No.", ColumnType.text),
            col("cheque", "Cheque No.", ColumnType.text), col("amount", "Amount Received", ColumnType.money), col("remarks", "Remarks", ColumnType.text),
            col("_paymentId", "Payment ID", ColumnType.number));
        List<Map<String, Object>> rows = new ArrayList<>();
        for (Payment p : payments.findRegister(f.from(), f.to())) {
            if (f.customerId() != null && !f.customerId().equals(p.getInvoice().getCustomer().getId())) continue;
            rows.add(row("paymentDate", p.getPaymentDate(), "invoiceNumber", p.getInvoice().getInvoiceNumber(), "customer", p.getInvoice().getBillTo().getName(),
                "mode", p.getMode().name(), "utr", p.getUtrNumber(), "cheque", p.getChequeNumber(), "amount", p.getAmount(), "remarks", p.getRemarks(),
                "_paymentId", p.getId()));
        }
        return table("Payment Register", cols, rows, "invoiceNumber", "amount");
    }

    private List<Invoice> active(Filter f) {
        return invoices.findActiveBetween(f.from(), f.to()).stream()
            .filter(i -> f.customerId() == null || f.customerId().equals(i.getCustomer().getId())).toList();
    }

    /** Returns {sortable key, display label}. Yearly buckets follow the Indian financial year. */
    private static String[] periodKey(LocalDate d, Period period) {
        return switch (period) {
            case DAILY -> new String[] {d.toString(), com.mahimabilling.common.Formats.date(d)};
            case WEEKLY -> {
                LocalDate start = d.with(TemporalAdjusters.previousOrSame(DayOfWeek.MONDAY));
                yield new String[] {start.toString(), "Week of " + com.mahimabilling.common.Formats.date(start)};
            }
            case MONTHLY -> new String[] {d.getYear() + "-" + String.format("%02d", d.getMonthValue()), MONTH.format(d)};
            case YEARLY -> new String[] {String.valueOf(FinancialYear.startYear(d)), "FY " + FinancialYear.label(FinancialYear.startYear(d))};
        };
    }

    private static ReportTable table(String title, List<Column> cols, List<Map<String, Object>> rows, String labelKey, String... sumKeys) {
        if (rows.isEmpty()) return new ReportTable(title, cols, rows, null);
        Map<String, Object> totals = new LinkedHashMap<>();
        totals.put(labelKey, "Total");
        for (String key : sumKeys) {
            if (key.equals(labelKey)) continue;
            boolean isLong = rows.get(0).get(key) instanceof Long;
            BigDecimal sum = BigDecimal.ZERO;
            for (Map<String, Object> r : rows) {
                Object v = r.get(key);
                if (v instanceof BigDecimal b) sum = sum.add(b);
                else if (v instanceof Long l) sum = sum.add(BigDecimal.valueOf(l));
            }
            totals.put(key, isLong ? (Object) sum.longValue() : sum);
        }
        return new ReportTable(title, cols, rows, totals);
    }

    private static Column col(String key, String label, ColumnType type) { return new Column(key, label, type); }

    private static Map<String, Object> row(Object... kv) {
        Map<String, Object> m = new LinkedHashMap<>();
        for (int i = 0; i < kv.length; i += 2) m.put((String) kv[i], kv[i + 1]);
        return m;
    }

    private static BigDecimal zero() { return BigDecimal.ZERO.setScale(2); }
    private static Object add(Object a, BigDecimal b) { return ((BigDecimal) a).add(b); }
}
