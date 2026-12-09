package com.mahimabilling.invoice;

import java.math.BigDecimal;
import java.math.RoundingMode;

/** Converts amounts to words using the Indian numbering system (thousand, lakh, crore). */
public final class AmountInWords {
    private static final String[] ONES = {"", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten",
        "Eleven", "Twelve", "Thirteen", "Fourteen", "Fifteen", "Sixteen", "Seventeen", "Eighteen", "Nineteen"};
    private static final String[] TENS = {"", "", "Twenty", "Thirty", "Forty", "Fifty", "Sixty", "Seventy", "Eighty", "Ninety"};

    private AmountInWords() {}

    public static String of(BigDecimal amount) {
        if (amount == null || amount.signum() < 0) throw new IllegalArgumentException("Amount must not be negative");
        BigDecimal rounded = amount.setScale(2, RoundingMode.HALF_UP);
        long rupees = rounded.toBigInteger().longValueExact();
        int paise = rounded.remainder(BigDecimal.ONE).movePointRight(2).intValue();
        StringBuilder out = new StringBuilder(rupees == 0 && paise > 0 ? "" : words(rupees));
        if (paise > 0) {
            if (out.length() > 0) out.append(" and ");
            out.append(words(paise)).append(" Paise");
        }
        return out.append(" Only").toString();
    }

    private static String words(long n) {
        if (n == 0) return "Zero";
        StringBuilder sb = new StringBuilder();
        append(sb, n / 10_000_000L, " Crore", true);
        append(sb, (n / 100_000L) % 100, " Lakh", false);
        append(sb, (n / 1_000L) % 100, " Thousand", false);
        append(sb, (n / 100L) % 10, " Hundred", false);
        long rest = n % 100;
        if (rest > 0) {
            if (sb.length() > 0) sb.append(' ');
            sb.append(rest < 20 ? ONES[(int) rest] : TENS[(int) rest / 10] + (rest % 10 > 0 ? " " + ONES[(int) rest % 10] : ""));
        }
        return sb.toString();
    }

    private static void append(StringBuilder sb, long value, String unit, boolean recurse) {
        if (value == 0) return;
        if (sb.length() > 0) sb.append(' ');
        sb.append(recurse ? words(value) : value < 20 ? ONES[(int) value] : TENS[(int) value / 10] + (value % 10 > 0 ? " " + ONES[(int) value % 10] : "")).append(unit);
    }
}
