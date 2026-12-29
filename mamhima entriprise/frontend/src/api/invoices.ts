import { api, fetchBlob } from './client';
import { pdfBlob } from '../utils/pdfActions';
import type {
  Invoice,
  InvoiceFilters,
  InvoiceRequest,
  InvoiceSummary,
  Page,
  PdfCopy,
  Payment,
  PaymentRequest,
} from '../types/api';

export interface InvoiceListParams extends InvoiceFilters {
  page?: number;
  size?: number;
}

export const listInvoices = async (params: InvoiceListParams): Promise<Page<InvoiceSummary>> => {
  const clean = Object.fromEntries(Object.entries(params).filter(([, v]) => v !== '' && v !== undefined));
  return (await api.get<Page<InvoiceSummary>>('/invoices', { params: clean })).data;
};

export const getInvoice = async (id: number): Promise<Invoice> => (await api.get<Invoice>(`/invoices/${id}`)).data;

export const createInvoice = async (body: InvoiceRequest): Promise<Invoice> =>
  (await api.post<Invoice>('/invoices', body)).data;

export const updateInvoice = async (id: number, body: InvoiceRequest): Promise<Invoice> =>
  (await api.put<Invoice>(`/invoices/${id}`, body)).data;

export const cancelInvoice = async (id: number): Promise<Invoice> =>
  (await api.post<Invoice>(`/invoices/${id}/cancel`)).data;

export const fetchInvoicePdf = async (id: number, copy: PdfCopy): Promise<Blob> =>
  pdfBlob(await fetchBlob(`/invoices/${id}/pdf`, { copy }));

export const fetchPaymentReceiptPdf = async (paymentId: number): Promise<Blob> =>
  pdfBlob(await fetchBlob(`/payments/${paymentId}/receipt/pdf`));

export const recordPayment = async (invoiceId: number, body: PaymentRequest): Promise<Payment> =>
  (await api.post<Payment>(`/invoices/${invoiceId}/payments`, body)).data;

export const deletePayment = async (paymentId: number): Promise<void> => {
  await api.delete(`/payments/${paymentId}`);
};
