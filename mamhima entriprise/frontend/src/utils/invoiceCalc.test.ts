import { describe, expect, it } from 'vitest';
import { calcInvoice, calcItem, isInterState, round2, roundHalfUp } from './invoiceCalc';

describe('calcItem', () => {
  it('computes intra-state CGST + SGST for 88 x 350 @ 5%', () => {
    const r = calcItem({ quantity: 88, rate: 350, discountPercent: 0, gstRate: 5 }, false);
    expect(r.taxableAmount).toBe(30800);
    expect(r.cgstRate).toBe(2.5);
    expect(r.cgstAmount).toBe(770);
    expect(r.sgstAmount).toBe(770);
    expect(r.igstAmount).toBe(0);
    expect(r.totalAmount).toBe(32340);
  });

  it('computes 130 x 350 @ 5% as 47775', () => {
    const r = calcItem({ quantity: 130, rate: 350, discountPercent: 0, gstRate: 5 }, false);
    expect(r.taxableAmount).toBe(45500);
    expect(r.totalAmount).toBe(47775);
  });

  it('uses IGST only for inter-state supply', () => {
    const r = calcItem({ quantity: 88, rate: 350, discountPercent: 0, gstRate: 5 }, true);
    expect(r.cgstAmount).toBe(0);
    expect(r.sgstAmount).toBe(0);
    expect(r.igstRate).toBe(5);
    expect(r.igstAmount).toBe(1540);
    expect(r.totalAmount).toBe(32340);
  });

  it('applies the discount before tax', () => {
    const r = calcItem({ quantity: 10, rate: 100, discountPercent: 10, gstRate: 18 }, false);
    expect(r.grossAmount).toBe(1000);
    expect(r.discountAmount).toBe(100);
    expect(r.taxableAmount).toBe(900);
    expect(r.cgstAmount).toBe(81);
    expect(r.totalAmount).toBe(1062);
  });

  it('rounds half up to 2 decimals', () => {
    expect(round2(1.005)).toBe(1.01);
    expect(round2(2.675)).toBe(2.68);
    expect(roundHalfUp(0.5, 0)).toBe(1);
  });
});

describe('calcInvoice', () => {
  it('rounds the grand total to the nearest rupee and records the round-off', () => {
    const r = calcInvoice(
      [{ quantity: 1, rate: 100.25, discountPercent: 0, gstRate: 5 }],
      false,
    );
    // taxable 100.25, cgst 2.51 (2.50625), sgst 2.51 => 105.27
    expect(r.totalTaxable).toBe(100.25);
    expect(r.totalCgst).toBe(2.51);
    expect(r.grandTotal).toBe(105);
    expect(r.roundOff).toBe(-0.27);
  });

  it('sums lines and groups the tax summary by GST rate', () => {
    const r = calcInvoice(
      [
        { quantity: 88, rate: 350, discountPercent: 0, gstRate: 5 },
        { quantity: 130, rate: 350, discountPercent: 0, gstRate: 5 },
        { quantity: 1, rate: 1000, discountPercent: 0, gstRate: 18 },
      ],
      false,
    );
    expect(r.taxSummary).toHaveLength(2);
    expect(r.taxSummary[0].gstRate).toBe(5);
    expect(r.taxSummary[0].taxableAmount).toBe(76300);
    expect(r.grandTotal).toBe(80115 + 1180);
    expect(r.roundOff).toBe(0);
  });
});

describe('isInterState', () => {
  it('compares the place-of-supply code with the company state code', () => {
    expect(isInterState('Odisha (21)', '21')).toBe(false);
    expect(isInterState('Delhi (07)', '21')).toBe(true);
  });
});
