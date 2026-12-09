const inr = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' });
const plain = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 3 });
const compact = new Intl.NumberFormat('en-IN', { notation: 'compact', maximumFractionDigits: 1 });

export const formatMoney = (value: number | null | undefined): string => inr.format(value ?? 0);

export const formatNumber = (value: number | null | undefined): string => plain.format(value ?? 0);

export const formatCompact = (value: number): string => compact.format(value);

/** Money without the currency symbol, always 2 decimals (for table cells). */
export const formatAmount = (value: number | null | undefined): string =>
  new Intl.NumberFormat('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(value ?? 0);

export const statusLabel = (status: string): string => status.replace('_', ' ');
