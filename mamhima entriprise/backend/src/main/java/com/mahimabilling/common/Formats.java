package com.mahimabilling.common;

import java.math.BigDecimal;
import java.text.NumberFormat;
import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.util.Locale;

/** Display formatting shared by the PDF invoice and report exports (Indian digit grouping, dd-MM-yyyy dates). */
public final class Formats {
    private static final DateTimeFormatter DATE = DateTimeFormatter.ofPattern("dd-MM-yyyy");

    private Formats() {}

    public static String money(BigDecimal value) { return number(value, 2); }

    public static String quantity(BigDecimal value) { return number(value, 3); }

    public static String percent(BigDecimal value) { return value == null ? "" : value.stripTrailingZeros().scale() < 0 ? value.setScale(0).toPlainString() : value.stripTrailingZeros().toPlainString(); }

    public static String date(LocalDate date) { return date == null ? "" : DATE.format(date); }

    private static String number(BigDecimal value, int decimals) {
        if (value == null) return "";
        NumberFormat format = NumberFormat.getNumberInstance(new Locale("en", "IN"));
        format.setMinimumFractionDigits(decimals);
        format.setMaximumFractionDigits(decimals);
        return format.format(value);
    }
}
