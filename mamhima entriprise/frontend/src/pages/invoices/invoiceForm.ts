import type { Address, Customer, Invoice, InvoiceRequest, Party } from '../../types/api';
import { addDays } from '../../utils/dates';
import { findStateByCode, findStateByName, stateLabel } from '../../utils/states';
import type { Company } from '../../types/api';

export interface PartyValues {
  name: string;
  gstin: string;
  address: string;
  state: string;
  contact: string;
}

export interface ItemValues {
  description: string;
  hsnSac: string;
  quantity: number;
  unit: string;
  rate: number;
  discountPercent: number;
  gstRate: number;
}

export interface InvoiceFormValues {
  companyId: number | '';
  customerId: number | '';
  invoiceDate: string;
  dueDate: string;
  placeOfSupply: string;
  reverseCharge: boolean;
  vehicleNumber: string;
  poNumber: string;
  challanNumber: string;
  notes: string;
  billTo: PartyValues;
  shipTo: PartyValues;
  items: ItemValues[];
}

export const emptyParty = (): PartyValues => ({ name: '', gstin: '', address: '', state: '', contact: '' });

export const emptyItem = (): ItemValues => ({
  description: '',
  hsnSac: '',
  quantity: 1,
  unit: 'Nos',
  rate: 0,
  discountPercent: 0,
  gstRate: 18,
});

export function formatAddress(a?: Address): string {
  if (!a) return '';
  const base = [a.line, a.city, a.district, a.state].filter((p) => p && p.trim()).join(', ');
  return a.pinCode ? `${base} - ${a.pinCode}` : base;
}

export function partyFromCustomer(c: Customer, address: Address): PartyValues {
  return {
    name: c.companyName?.trim() || c.customerName,
    gstin: c.gstNumber ?? '',
    address: formatAddress(address),
    state: address.state ?? '',
    contact: [c.contactPerson, c.mobileNumber, c.email].filter((p) => p && p.trim()).join(', '),
  };
}

const partyToValues = (p: Party): PartyValues => ({
  name: p.name ?? '',
  gstin: p.gstin ?? '',
  address: p.address ?? '',
  state: p.state ?? '',
  contact: p.contact ?? '',
});

export const sameParty = (a: PartyValues, b: PartyValues): boolean =>
  a.name === b.name && a.gstin === b.gstin && a.address === b.address && a.state === b.state && a.contact === b.contact;

export function defaultPlaceOfSupply(customer: Customer | null, company: Company | undefined): string {
  const customerState = findStateByName(customer?.billingAddress?.state) ?? findStateByName(customer?.shippingAddress?.state);
  if (customerState) return stateLabel(customerState);
  if (!company) return '';
  const companyState = findStateByCode(company.stateCode);
  return companyState ? stateLabel(companyState) : `${company.state} (${company.stateCode})`;
}

export const dueDateFor = (invoiceDate: string, customer: Customer | null): string =>
  customer && invoiceDate ? addDays(invoiceDate, customer.creditDays ?? 0) : '';

export function invoiceToFormValues(inv: Invoice): InvoiceFormValues {
  return {
    companyId: inv.companyId,
    customerId: inv.customerId,
    invoiceDate: inv.invoiceDate,
    dueDate: inv.dueDate ?? '',
    placeOfSupply: inv.placeOfSupply,
    reverseCharge: inv.reverseCharge,
    vehicleNumber: inv.vehicleNumber ?? '',
    poNumber: inv.poNumber ?? '',
    challanNumber: inv.challanNumber ?? '',
    notes: inv.notes ?? '',
    billTo: partyToValues(inv.billTo),
    shipTo: partyToValues(inv.shipTo),
    items: inv.items.map((i) => ({
      description: i.description,
      hsnSac: i.hsnSac ?? '',
      quantity: i.quantity,
      unit: i.unit,
      rate: i.rate,
      discountPercent: i.discountPercent,
      gstRate: i.gstRate,
    })),
  };
}

const opt = (v: string): string | undefined => (v.trim() === '' ? undefined : v.trim());

const toParty = (p: PartyValues): Party => ({
  name: p.name.trim(),
  gstin: opt(p.gstin),
  address: opt(p.address),
  state: opt(p.state),
  contact: opt(p.contact),
});

export function formValuesToRequest(v: InvoiceFormValues): InvoiceRequest {
  return {
    companyId: Number(v.companyId),
    customerId: Number(v.customerId),
    invoiceDate: v.invoiceDate,
    dueDate: opt(v.dueDate),
    placeOfSupply: v.placeOfSupply,
    reverseCharge: v.reverseCharge,
    vehicleNumber: opt(v.vehicleNumber),
    poNumber: opt(v.poNumber),
    challanNumber: opt(v.challanNumber),
    notes: opt(v.notes),
    billTo: toParty(v.billTo),
    shipTo: toParty(v.shipTo),
    items: v.items.map((i) => ({
      description: i.description.trim(),
      hsnSac: opt(i.hsnSac),
      quantity: i.quantity,
      unit: i.unit.trim(),
      rate: i.rate,
      discountPercent: i.discountPercent,
      gstRate: i.gstRate,
    })),
  };
}
