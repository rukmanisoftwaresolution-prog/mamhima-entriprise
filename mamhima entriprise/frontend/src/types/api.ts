export type Role = 'ADMIN' | 'ACCOUNTANT' | 'VIEWER';

export interface ApiErrorBody {
  message?: string;
  fieldErrors?: Record<string, string>;
}

export interface Page<T> {
  content: T[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
}

export interface LoginResponse {
  token: string;
  username: string;
  fullName: string;
  role: Role;
  expiresAt: string;
}

export interface CurrentUser {
  username: string;
  fullName: string;
  role: Role;
}

export interface UserAccount {
  id: number;
  username: string;
  fullName: string;
  email?: string | null;
  role: Role;
  enabled: boolean;
  passwordResetRequested: boolean;
}

export interface CreateUserRequest {
  username: string;
  fullName: string;
  email?: string;
  password: string;
  role: Role;
}

export interface UpdateUserRequest {
  fullName: string;
  email?: string;
  role: Role;
  enabled: boolean;
}

export interface Address {
  line?: string | null;
  city?: string | null;
  district?: string | null;
  state?: string | null;
  pinCode?: string | null;
}

export interface Customer {
  id?: number;
  customerName: string;
  companyName?: string | null;
  customerCode: string;
  gstNumber?: string | null;
  panNumber?: string | null;
  contactPerson?: string | null;
  mobileNumber?: string | null;
  alternateMobileNumber?: string | null;
  email?: string | null;
  billingAddress: Address;
  shippingAddress: Address;
  creditLimit: number;
  creditDays: number;
  openingBalance: number;
}

export interface CustomerProfile {
  customer: Customer;
  invoiceCount: number;
  totalInvoiced: number;
  totalReceived: number;
  outstanding: number;
  recentInvoices: InvoiceSummary[];
}

export interface Product {
  id?: number;
  productName: string;
  productCode: string;
  hsnSacCode?: string | null;
  description?: string | null;
  unit: string;
  gstRate: number;
  defaultRate: number;
}

export interface Company {
  id?: number;
  companyName: string;
  gstin: string;
  pan?: string | null;
  address: string;
  state: string;
  stateCode: string;
  mobile?: string | null;
  email?: string | null;
  website?: string | null;
  bankName?: string | null;
  branchName?: string | null;
  accountNumber?: string | null;
  ifscCode?: string | null;
  upiId?: string | null;
  terms?: string | null;
  active: boolean;
  logoDataUrl?: string | null;
  signatureDataUrl?: string | null;
}

export type InvoiceStatus = 'PENDING' | 'PARTIAL_PAID' | 'PAID' | 'CANCELLED';
export type PdfCopy = 'ORIGINAL' | 'DUPLICATE' | 'TRIPLICATE';
export type PaymentMode = 'CASH' | 'UPI' | 'IMPS' | 'NEFT' | 'RTGS' | 'CHEQUE';

export interface Party {
  name: string;
  gstin?: string | null;
  address?: string | null;
  state?: string | null;
  contact?: string | null;
}

export interface InvoiceItemRequest {
  description: string;
  hsnSac?: string;
  quantity: number;
  unit: string;
  rate: number;
  discountPercent: number;
  gstRate: number;
}

export interface InvoiceRequest {
  companyId: number;
  customerId: number;
  invoiceDate: string;
  dueDate?: string;
  placeOfSupply: string;
  reverseCharge: boolean;
  vehicleNumber?: string;
  poNumber?: string;
  challanNumber?: string;
  billTo: Party;
  shipTo: Party;
  notes?: string;
  items: InvoiceItemRequest[];
}

export interface InvoiceItem {
  id: number;
  lineNo: number;
  description: string;
  hsnSac?: string | null;
  quantity: number;
  unit: string;
  rate: number;
  discountPercent: number;
  grossAmount: number;
  discountAmount: number;
  taxableAmount: number;
  gstRate: number;
  cgstRate: number;
  cgstAmount: number;
  sgstRate: number;
  sgstAmount: number;
  igstRate: number;
  igstAmount: number;
  totalAmount: number;
}

export interface TaxSummaryRow {
  gstRate: number;
  quantity: number;
  taxableAmount: number;
  cgstAmount: number;
  sgstAmount: number;
  igstAmount: number;
  totalTax: number;
}

export interface Payment {
  id: number;
  invoiceId: number;
  invoiceNumber: string;
  customerName: string;
  paymentDate: string;
  amount: number;
  balanceAfter: number;
  mode: PaymentMode;
  utrNumber?: string | null;
  chequeNumber?: string | null;
  remarks?: string | null;
  createdBy?: string | null;
}

export interface PaymentRequest {
  paymentDate: string;
  amount: number;
  mode: PaymentMode;
  utrNumber?: string;
  chequeNumber?: string;
  remarks?: string;
}

export interface Invoice {
  id: number;
  invoiceNumber: string;
  financialYear: string;
  companyId: number;
  companyName: string;
  customerId: number;
  customerName: string;
  invoiceDate: string;
  dueDate?: string | null;
  placeOfSupply: string;
  interState: boolean;
  reverseCharge: boolean;
  vehicleNumber?: string | null;
  poNumber?: string | null;
  challanNumber?: string | null;
  billTo: Party;
  shipTo: Party;
  notes?: string | null;
  items: InvoiceItem[];
  taxSummary: TaxSummaryRow[];
  totalGross: number;
  totalDiscount: number;
  totalTaxable: number;
  totalCgst: number;
  totalSgst: number;
  totalIgst: number;
  totalTax: number;
  roundOff: number;
  grandTotal: number;
  amountInWords: string;
  amountPaid: number;
  balanceAmount: number;
  status: InvoiceStatus;
  createdAt: string;
  payments: Payment[];
}

export interface InvoiceSummary {
  id: number;
  invoiceNumber: string;
  invoiceDate: string;
  dueDate?: string | null;
  customerName: string;
  customerGstin?: string | null;
  vehicleNumber?: string | null;
  grandTotal: number;
  amountPaid: number;
  balanceAmount: number;
  status: InvoiceStatus;
  companyName: string;
}

export interface InvoiceFilters {
  invoiceNumber?: string;
  customerName?: string;
  gstNumber?: string;
  vehicleNumber?: string;
  from?: string;
  to?: string;
  status?: InvoiceStatus | '';
  companyId?: number;
}

export interface Dashboard {
  todayRevenue: number;
  monthlyRevenue: number;
  totalRevenue: number;
  totalInvoiceAmount: number;
  totalReceived: number;
  outstandingAmount: number;
  gstLiability: number;
  monthlyRevenueTrend: { label: string; revenue: number }[];
  customerRevenueTrend: { customerName: string; revenue: number }[];
  paymentStatusTrend: { label: string; pending: number; partialPaid: number; paid: number }[];
}

export type ReportType =
  | 'sales'
  | 'customer-revenue'
  | 'outstanding'
  | 'gst'
  | 'invoice-register'
  | 'payment-register';

export type ReportPeriod = 'DAILY' | 'WEEKLY' | 'MONTHLY' | 'YEARLY';
export type ReportColumnType = 'text' | 'number' | 'money' | 'date';

export interface ReportColumn {
  key: string;
  label: string;
  type: ReportColumnType;
}

export type ReportCell = string | number | boolean | null | undefined;

export interface ReportTable {
  title: string;
  columns: ReportColumn[];
  rows: Record<string, ReportCell>[];
  totals: Record<string, ReportCell> | null;
}

export interface ReportParams {
  from?: string;
  to?: string;
  period?: ReportPeriod;
  customerId?: number;
  status?: InvoiceStatus | '';
}

export interface AuditLog {
  id: number;
  timestamp: string;
  username: string;
  action: string;
  entityType?: string | null;
  entityId?: string | number | null;
  details?: string | null;
}
