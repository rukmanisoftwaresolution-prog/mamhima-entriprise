package com.mahimabilling.invoice;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.TreeMap;

/** Pure GST invoice arithmetic. All monetary values are rounded HALF_UP to two decimals. */
public final class InvoiceCalculator {
    private static final BigDecimal HUNDRED = BigDecimal.valueOf(100);
    private static final BigDecimal TWO_HUNDRED = BigDecimal.valueOf(200);

    private InvoiceCalculator() {}

    public record LineInput(BigDecimal quantity, BigDecimal rate, BigDecimal discountPercent, BigDecimal gstRate) {}

    public record LineResult(BigDecimal gross, BigDecimal discountAmount, BigDecimal taxable, BigDecimal gstRate,
                             BigDecimal cgstRate, BigDecimal cgstAmount, BigDecimal sgstRate, BigDecimal sgstAmount,
                             BigDecimal igstRate, BigDecimal igstAmount, BigDecimal total) {}

    public record TaxSummaryRow(BigDecimal gstRate, BigDecimal quantity, BigDecimal taxableAmount, BigDecimal cgstAmount,
                                BigDecimal sgstAmount, BigDecimal igstAmount, BigDecimal totalTax) {}

    public record Result(List<LineResult> lines, List<TaxSummaryRow> taxSummary, BigDecimal totalGross, BigDecimal totalDiscount,
                         BigDecimal totalTaxable, BigDecimal totalCgst, BigDecimal totalSgst, BigDecimal totalIgst,
                         BigDecimal roundOff, BigDecimal grandTotal) {
        public BigDecimal totalTax() { return totalCgst.add(totalSgst).add(totalIgst); }
    }

    public static Result calculate(List<LineInput> inputs, boolean interState) {
        List<LineResult> lines = new ArrayList<>();
        Map<BigDecimal, BigDecimal[]> summary = new TreeMap<>(); // qty, taxable, cgst, sgst, igst
        BigDecimal gross = zero(), discount = zero(), taxable = zero(), cgst = zero(), sgst = zero(), igst = zero(), subtotal = zero();

        for (LineInput in : inputs) {
            BigDecimal rate = money(in.gstRate());
            BigDecimal lineGross = money(in.quantity().multiply(in.rate()));
            BigDecimal lineDiscount = money(lineGross.multiply(in.discountPercent()).divide(HUNDRED));
            BigDecimal lineTaxable = lineGross.subtract(lineDiscount);

            BigDecimal cgstRate = interState ? zero() : money(rate.divide(BigDecimal.valueOf(2)));
            BigDecimal sgstRate = cgstRate;
            BigDecimal igstRate = interState ? rate : zero();
            // Half-rate tax is derived from the full rate so odd rates (e.g. 0.05) do not lose precision.
            BigDecimal cgstAmount = interState ? zero() : money(lineTaxable.multiply(rate).divide(TWO_HUNDRED));
            BigDecimal sgstAmount = cgstAmount;
            BigDecimal igstAmount = interState ? money(lineTaxable.multiply(rate).divide(HUNDRED)) : zero();
            BigDecimal total = lineTaxable.add(cgstAmount).add(sgstAmount).add(igstAmount);

            lines.add(new LineResult(lineGross, lineDiscount, lineTaxable, rate, cgstRate, cgstAmount, sgstRate, sgstAmount,
                igstRate, igstAmount, total));

            gross = gross.add(lineGross); discount = discount.add(lineDiscount); taxable = taxable.add(lineTaxable);
            cgst = cgst.add(cgstAmount); sgst = sgst.add(sgstAmount); igst = igst.add(igstAmount); subtotal = subtotal.add(total);

            BigDecimal[] row = summary.computeIfAbsent(rate, k -> new BigDecimal[] {BigDecimal.ZERO.setScale(3), zero(), zero(), zero(), zero()});
            row[0] = row[0].add(in.quantity().setScale(3, RoundingMode.HALF_UP));
            row[1] = row[1].add(lineTaxable); row[2] = row[2].add(cgstAmount); row[3] = row[3].add(sgstAmount); row[4] = row[4].add(igstAmount);
        }

        List<TaxSummaryRow> taxSummary = new ArrayList<>();
        summary.forEach((rate, v) -> taxSummary.add(new TaxSummaryRow(rate, v[0], v[1], v[2], v[3], v[4], v[2].add(v[3]).add(v[4]))));

        BigDecimal grandTotal = subtotal.setScale(0, RoundingMode.HALF_UP).setScale(2);
        return new Result(lines, taxSummary, gross, discount, taxable, cgst, sgst, igst, grandTotal.subtract(subtotal), grandTotal);
    }

    private static BigDecimal money(BigDecimal value) { return value.setScale(2, RoundingMode.HALF_UP); }
    private static BigDecimal zero() { return BigDecimal.ZERO.setScale(2); }
}
