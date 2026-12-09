import type { TaxSummaryRow } from '../types/api';

export interface CalcItemInput {
  quantity: number;
  rate: number;
  discountPercent: number;
  gstRate: number;
}

export interface CalcItemResult {
  grossAmount: number;
  discountAmount: number;
  taxableAmount: number;
  cgstRate: number;
  cgstAmount: number;
  sgstRate: number;
  sgstAmount: number;
  igstRate: number;
  igstAmount: number;
  totalAmount: number;
}

export interface InvoiceTotals {
  totalGross: number;
  totalDiscount: number;
  totalTaxable: number;
  totalCgst: number;
  totalSgst: number;
  totalIgst: number;
  totalTax: number;
  roundOff: number;
  grandTotal: number;
  taxSummary: TaxSummaryRow[];
}

export interface InvoiceCalcResult extends InvoiceTotals {
  items: CalcItemResult[];
}

const finite = (n: number): number => (Number.isFinite(n) ? n : 0);

/** Rounds half-up (away from zero) to `dp` decimals, immune to binary floating point noise. */
export function roundHalfUp(value: number, dp = 2): number {
  const v = finite(value);
  const sign = v < 0 ? -1 : 1;
  const [intPart, fracPart = ''] = Math.abs(v).toFixed(10).split('.');
  let scaled = Number(intPart + fracPart.slice(0, dp));
  if (fracPart.charAt(dp) >= '5') scaled += 1;
  return (sign * scaled) / 10 ** dp + 0; // "+ 0" turns -0 into 0
}

export const round2 = (value: number): number => roundHalfUp(value, 2);

/** Place of supply looks like "Odisha (21)"; returns the 2-digit state code or null. */
export function stateCodeOf(placeOfSupply: string | undefined | null): string | null {
  const match = /\((\d{2})\)\s*$/.exec(placeOfSupply ?? '');
  return match ? match[1] : null;
}

export function isInterState(placeOfSupply: string | undefined | null, companyStateCode: string | undefined | null): boolean {
  const pos = stateCodeOf(placeOfSupply);
  if (!pos || !companyStateCode) return false;
  return pos !== companyStateCode.trim();
}

export function calcItem(input: CalcItemInput, interState: boolean): CalcItemResult {
  const gstRate = finite(input.gstRate);
  const grossAmount = round2(finite(input.quantity) * finite(input.rate));
  const discountAmount = round2((grossAmount * finite(input.discountPercent)) / 100);
  const taxableAmount = round2(grossAmount - discountAmount);
  const halfRate = interState ? 0 : gstRate / 2;
  const igstRate = interState ? gstRate : 0;
  const cgstAmount = round2((taxableAmount * halfRate) / 100);
  const sgstAmount = round2((taxableAmount * halfRate) / 100);
  const igstAmount = round2((taxableAmount * igstRate) / 100);
  const totalAmount = round2(taxableAmount + cgstAmount + sgstAmount + igstAmount);
  return {
    grossAmount,
    discountAmount,
    taxableAmount,
    cgstRate: halfRate,
    cgstAmount,
    sgstRate: halfRate,
    sgstAmount,
    igstRate,
    igstAmount,
    totalAmount,
  };
}

export function calcInvoice(items: CalcItemInput[], interState: boolean): InvoiceCalcResult {
  const results = items.map((item) => calcItem(item, interState));

  let totalGross = 0;
  let totalDiscount = 0;
  let totalTaxable = 0;
  let totalCgst = 0;
  let totalSgst = 0;
  let totalIgst = 0;
  let subtotal = 0;
  const groups = new Map<number, TaxSummaryRow>();

  results.forEach((r, index) => {
    totalGross = round2(totalGross + r.grossAmount);
    totalDiscount = round2(totalDiscount + r.discountAmount);
    totalTaxable = round2(totalTaxable + r.taxableAmount);
    totalCgst = round2(totalCgst + r.cgstAmount);
    totalSgst = round2(totalSgst + r.sgstAmount);
    totalIgst = round2(totalIgst + r.igstAmount);
    subtotal = round2(subtotal + r.totalAmount);

    const gstRate = finite(items[index].gstRate);
    const row = groups.get(gstRate) ?? {
      gstRate,
      quantity: 0,
      taxableAmount: 0,
      cgstAmount: 0,
      sgstAmount: 0,
      igstAmount: 0,
      totalTax: 0,
    };
    row.quantity = roundHalfUp(row.quantity + finite(items[index].quantity), 3);
    row.taxableAmount = round2(row.taxableAmount + r.taxableAmount);
    row.cgstAmount = round2(row.cgstAmount + r.cgstAmount);
    row.sgstAmount = round2(row.sgstAmount + r.sgstAmount);
    row.igstAmount = round2(row.igstAmount + r.igstAmount);
    row.totalTax = round2(row.cgstAmount + row.sgstAmount + row.igstAmount);
    groups.set(gstRate, row);
  });

  const grandTotal = roundHalfUp(subtotal, 0);
  return {
    items: results,
    totalGross,
    totalDiscount,
    totalTaxable,
    totalCgst,
    totalSgst,
    totalIgst,
    totalTax: round2(totalCgst + totalSgst + totalIgst),
    roundOff: round2(grandTotal - subtotal),
    grandTotal,
    taxSummary: [...groups.values()].sort((a, b) => a.gstRate - b.gstRate),
  };
}
