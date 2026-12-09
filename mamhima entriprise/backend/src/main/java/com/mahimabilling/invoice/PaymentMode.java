package com.mahimabilling.invoice;

public enum PaymentMode {
    CASH, UPI, IMPS, NEFT, RTGS, CHEQUE;

    public boolean requiresUtr() { return this == UPI || this == IMPS || this == NEFT || this == RTGS; }
}
