package com.mahimabilling.invoice;

import java.time.LocalDate;

/** Indian financial year helpers (1 April - 31 March). */
public final class FinancialYear {
    private FinancialYear() {}

    public static int startYear(LocalDate date) { return date.getMonthValue() >= 4 ? date.getYear() : date.getYear() - 1; }

    public static String label(int startYear) { return startYear + "-" + String.format("%02d", (startYear + 1) % 100); }

    public static LocalDate start(int startYear) { return LocalDate.of(startYear, 4, 1); }

    public static LocalDate end(int startYear) { return LocalDate.of(startYear + 1, 3, 31); }

    public static String invoiceNumber(int startYear, long sequence) { return String.format("INV-%d-%06d", startYear, sequence); }
}
