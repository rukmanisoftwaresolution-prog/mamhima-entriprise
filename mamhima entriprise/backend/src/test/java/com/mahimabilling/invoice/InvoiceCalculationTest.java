package com.mahimabilling.invoice;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import org.junit.jupiter.api.Test;

class InvoiceCalculationTest {

    private static BigDecimal d(String v) { return new BigDecimal(v); }

    private static InvoiceCalculator.LineInput line(String qty, String rate, String discount, String gst) {
        return new InvoiceCalculator.LineInput(d(qty), d(rate), d(discount), d(gst));
    }

    @Test
    void intraStateSplitsGstIntoCgstAndSgst_referenceInvoiceOne() {
        var result = InvoiceCalculator.calculate(List.of(line("88.000", "350.00", "0", "5")), false);
        var l = result.lines().get(0);
        assertThat(l.taxable()).isEqualByComparingTo("30800.00");
        assertThat(l.cgstRate()).isEqualByComparingTo("2.5");
        assertThat(l.cgstAmount()).isEqualByComparingTo("770.00");
        assertThat(l.sgstAmount()).isEqualByComparingTo("770.00");
        assertThat(l.igstAmount()).isEqualByComparingTo("0");
        assertThat(result.grandTotal()).isEqualByComparingTo("32340.00");
        assertThat(result.totalTax()).isEqualByComparingTo("1540.00");
    }

    @Test
    void referenceInvoiceTwoAndAmountInWords() {
        var result = InvoiceCalculator.calculate(List.of(line("130", "350", "0", "5")), false);
        assertThat(result.totalTaxable()).isEqualByComparingTo("45500.00");
        assertThat(result.grandTotal()).isEqualByComparingTo("47775.00");
        assertThat(AmountInWords.of(result.grandTotal())).isEqualTo("Forty Seven Thousand Seven Hundred Seventy Five Only");
        assertThat(AmountInWords.of(d("45775"))).isEqualTo("Forty Five Thousand Seven Hundred Seventy Five Only");
    }

    @Test
    void interStateUsesIgstOnly() {
        var result = InvoiceCalculator.calculate(List.of(line("10", "100", "0", "18")), true);
        var l = result.lines().get(0);
        assertThat(l.igstRate()).isEqualByComparingTo("18");
        assertThat(l.igstAmount()).isEqualByComparingTo("180.00");
        assertThat(l.cgstAmount()).isEqualByComparingTo("0");
        assertThat(l.sgstAmount()).isEqualByComparingTo("0");
        assertThat(result.grandTotal()).isEqualByComparingTo("1180.00");
    }

    @Test
    void discountReducesTaxableValueBeforeTax() {
        var l = InvoiceCalculator.calculate(List.of(line("2", "500", "10", "12")), false).lines().get(0);
        assertThat(l.gross()).isEqualByComparingTo("1000.00");
        assertThat(l.discountAmount()).isEqualByComparingTo("100.00");
        assertThat(l.taxable()).isEqualByComparingTo("900.00");
        assertThat(l.cgstAmount()).isEqualByComparingTo("54.00");
        assertThat(l.total()).isEqualByComparingTo("1008.00");
    }

    @Test
    void grandTotalIsRoundedToNearestRupeeWithRoundOff() {
        var result = InvoiceCalculator.calculate(List.of(line("3", "33.33", "0", "5")), false);
        // taxable 99.99; CGST and SGST each 2.49975 -> 2.50; subtotal 104.99
        assertThat(result.grandTotal()).isEqualByComparingTo("105.00");
        assertThat(result.roundOff()).isEqualByComparingTo("0.01");
    }

    @Test
    void taxSummaryGroupsLinesByRate() {
        var result = InvoiceCalculator.calculate(List.of(line("1", "100", "0", "5"), line("2", "100", "0", "5"), line("1", "200", "0", "18")), false);
        assertThat(result.taxSummary()).hasSize(2);
        var five = result.taxSummary().get(0);
        assertThat(five.gstRate()).isEqualByComparingTo("5");
        assertThat(five.quantity()).isEqualByComparingTo("3");
        assertThat(five.taxableAmount()).isEqualByComparingTo("300.00");
        assertThat(five.totalTax()).isEqualByComparingTo("15.00");
    }

    @Test
    void amountInWordsUsesIndianSystemAndPaise() {
        assertThat(AmountInWords.of(BigDecimal.ZERO)).isEqualTo("Zero Only");
        assertThat(AmountInWords.of(d("100000"))).isEqualTo("One Lakh Only");
        assertThat(AmountInWords.of(d("12345678"))).isEqualTo("One Crore Twenty Three Lakh Forty Five Thousand Six Hundred Seventy Eight Only");
        assertThat(AmountInWords.of(d("1500.50"))).isEqualTo("One Thousand Five Hundred and Fifty Paise Only");
        assertThat(AmountInWords.of(d("0.05"))).isEqualTo("Five Paise Only");
        assertThatThrownBy(() -> AmountInWords.of(d("-1"))).isInstanceOf(IllegalArgumentException.class);
    }

    @Test
    void financialYearStartsInApril() {
        assertThat(FinancialYear.startYear(LocalDate.of(2027, 1, 15))).isEqualTo(2026);
        assertThat(FinancialYear.startYear(LocalDate.of(2026, 3, 31))).isEqualTo(2025);
        assertThat(FinancialYear.startYear(LocalDate.of(2026, 4, 1))).isEqualTo(2026);
        assertThat(FinancialYear.label(2026)).isEqualTo("2026-27");
        assertThat(FinancialYear.invoiceNumber(2026, 1)).isEqualTo("INV-2026-000001");
    }
}
