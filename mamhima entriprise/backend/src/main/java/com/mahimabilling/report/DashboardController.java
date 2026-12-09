package com.mahimabilling.report;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.YearMonth;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import com.mahimabilling.common.BusinessTime;
import com.mahimabilling.invoice.Invoice;
import com.mahimabilling.invoice.InvoiceRepository;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/dashboard")
public class DashboardController {
    public record MonthlyRevenue(String label, BigDecimal revenue) {}
    public record CustomerRevenue(String customerName, BigDecimal revenue) {}
    public record StatusCount(String label, long pending, long partialPaid, long paid) {}
    public record Dashboard(BigDecimal todayRevenue, BigDecimal monthlyRevenue, BigDecimal totalRevenue, BigDecimal totalInvoiceAmount,
                            BigDecimal totalReceived, BigDecimal outstandingAmount, BigDecimal gstLiability,
                            List<MonthlyRevenue> monthlyRevenueTrend, List<CustomerRevenue> customerRevenueTrend,
                            List<StatusCount> paymentStatusTrend) {}

    private final InvoiceRepository invoices;

    public DashboardController(InvoiceRepository invoices) { this.invoices = invoices; }

    @GetMapping @Transactional(readOnly = true)
    public Dashboard dashboard() {
        LocalDate today = BusinessTime.today();
        YearMonth thisMonth = YearMonth.from(today);
        BigDecimal total = invoices.sumGrandTotal();
        BigDecimal received = invoices.sumAmountPaid();

        YearMonth first = thisMonth.minusMonths(11);
        List<Invoice> recent = invoices.findActiveBetween(first.atDay(1), thisMonth.atEndOfMonth());

        Map<YearMonth, BigDecimal> revenue = new LinkedHashMap<>();
        Map<YearMonth, long[]> status = new LinkedHashMap<>();
        for (YearMonth m = first; !m.isAfter(thisMonth); m = m.plusMonths(1)) {
            revenue.put(m, BigDecimal.ZERO.setScale(2));
            status.put(m, new long[3]);
        }
        Map<String, BigDecimal> byCustomer = new LinkedHashMap<>();
        for (Invoice i : recent) {
            YearMonth m = YearMonth.from(i.getInvoiceDate());
            revenue.merge(m, i.getGrandTotal(), BigDecimal::add);
            status.get(m)[switch (i.getStatus()) { case PAID -> 2; case PARTIAL_PAID -> 1; default -> 0; }]++;
            byCustomer.merge(i.getCustomer().getCustomerName(), i.getGrandTotal(), BigDecimal::add);
        }

        List<MonthlyRevenue> monthly = new ArrayList<>();
        revenue.forEach((m, v) -> monthly.add(new MonthlyRevenue(m.toString(), v)));
        List<StatusCount> statuses = new ArrayList<>();
        status.forEach((m, c) -> statuses.add(new StatusCount(m.toString(), c[0], c[1], c[2])));
        List<CustomerRevenue> top = byCustomer.entrySet().stream()
            .sorted((a, b) -> b.getValue().compareTo(a.getValue())).limit(10)
            .map(e -> new CustomerRevenue(e.getKey(), e.getValue())).toList();

        return new Dashboard(invoices.sumGrandTotalBetween(today, today), invoices.sumGrandTotalBetween(thisMonth.atDay(1), thisMonth.atEndOfMonth()),
            total, total, received, total.subtract(received), invoices.sumTaxBetween(thisMonth.atDay(1), thisMonth.atEndOfMonth()),
            monthly, top, statuses);
    }
}
