package com.mahimabilling.common;

import java.time.LocalDate;
import java.time.ZoneId;

/** Business dates are evaluated in Indian Standard Time regardless of the server time zone. */
public final class BusinessTime {
    public static final ZoneId ZONE = ZoneId.of("Asia/Kolkata");

    private BusinessTime() {}

    public static LocalDate today() { return LocalDate.now(ZONE); }
}
