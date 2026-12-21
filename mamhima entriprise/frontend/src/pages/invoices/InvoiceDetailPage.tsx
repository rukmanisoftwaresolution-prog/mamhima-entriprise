import { useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  Grid,
  IconButton,
  Skeleton,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Tooltip,
  Typography,
} from '@mui/material';
import EditIcon from '@mui/icons-material/EditOutlined';
import CancelIcon from '@mui/icons-material/BlockOutlined';
import PaymentsIcon from '@mui/icons-material/Payments';
import DeleteIcon from '@mui/icons-material/DeleteOutline';
import PreviewIcon from '@mui/icons-material/PictureAsPdfOutlined';
import DownloadIcon from '@mui/icons-material/Download';
import PrintIcon from '@mui/icons-material/Print';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link as RouterLink, useParams } from 'react-router-dom';
import { cancelInvoice, deletePayment, fetchInvoicePdf, fetchPaymentReceiptPdf, getInvoice } from '../../api/invoices';
import ConfirmDialog from '../../components/common/ConfirmDialog';
import PageHeader from '../../components/common/PageHeader';
import QueryError from '../../components/common/QueryError';
import StatusChip from '../../components/common/StatusChip';
import InvoiceItemsReadonly from '../../components/invoice/InvoiceItemsReadonly';
import InvoiceTotalsPanel from '../../components/invoice/InvoiceTotalsPanel';
import PaymentDialog from '../../components/invoice/PaymentDialog';
import PdfPreviewDialog from '../../components/invoice/PdfPreviewDialog';
import PaymentReceiptPreviewDialog from '../../components/invoice/PaymentReceiptPreviewDialog';
import { useAuth } from '../../context/AuthContext';
import { useNotify } from '../../context/NotifyContext';
import type { Party, Payment } from '../../types/api';
import { formatDate } from '../../utils/dates';
import { formatAmount, formatMoney } from '../../utils/format';
import { printPdfBlob, saveBlob } from '../../utils/pdfActions';

function Field({ label, value }: { label: string; value?: string | null }) {
  return (
    <Box>
      <Typography variant="caption" color="text.secondary">
        {label}
      </Typography>
      <Typography variant="body2" sx={{ wordBreak: 'break-word' }}>
        {value || '—'}
      </Typography>
    </Box>
  );
}

function PartyCard({ title, party }: { title: string; party: Party }) {
  return (
    <Card sx={{ height: '100%' }}>
      <CardContent>
        <Typography variant="h6" component="h2" gutterBottom>
          {title}
        </Typography>
        <Typography fontWeight={700}>{party.name}</Typography>
        <Typography variant="body2" sx={{ whiteSpace: 'pre-line' }}>
          {party.address || '—'}
        </Typography>
        <Grid container spacing={1} sx={{ mt: 0.5 }}>
          <Grid item xs={6}><Field label="GSTIN" value={party.gstin} /></Grid>
          <Grid item xs={6}><Field label="State" value={party.state} /></Grid>
          <Grid item xs={12}><Field label="Contact" value={party.contact} /></Grid>
        </Grid>
      </CardContent>
    </Card>
  );
}

export default function InvoiceDetailPage() {
  const { id } = useParams();
  const invoiceId = Number(id);
  const { canWrite, isAdmin } = useAuth();
  const { notify, notifyError } = useNotify();
  const queryClient = useQueryClient();
  const [previewOpen, setPreviewOpen] = useState(false);
  const [paymentOpen, setPaymentOpen] = useState(false);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [paymentToDelete, setPaymentToDelete] = useState<Payment | null>(null);
  const [pdfBusy, setPdfBusy] = useState<'download' | 'print' | null>(null);
  const [receiptPreview, setReceiptPreview] = useState<{ id: number; label: string } | null>(null);
  const [receiptBusy, setReceiptBusy] = useState<number | null>(null);

  const { data: invoice, isLoading, error, refetch } = useQuery({
    queryKey: ['invoices', 'detail', invoiceId],
    queryFn: () => getInvoice(invoiceId),
    enabled: Number.isFinite(invoiceId),
  });

  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: ['invoices'] });
    void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    void queryClient.invalidateQueries({ queryKey: ['customer-profile'] });
    void queryClient.invalidateQueries({ queryKey: ['reports'] });
  };

  const cancel = useMutation({
    mutationFn: () => cancelInvoice(invoiceId),
    onSuccess: () => {
      invalidate();
      notify('Invoice cancelled');
      setCancelOpen(false);
    },
    onError: (err) => {
      notifyError(err);
      setCancelOpen(false);
    },
  });

  const removePayment = useMutation({
    mutationFn: (paymentId: number) => deletePayment(paymentId),
    onSuccess: () => {
      invalidate();
      notify('Payment deleted');
      setPaymentToDelete(null);
    },
    onError: (err) => {
      notifyError(err);
      setPaymentToDelete(null);
    },
  });

  const runPdf = async (action: 'download' | 'print') => {
    if (!invoice) return;
    setPdfBusy(action);
    try {
      const blob = await fetchInvoicePdf(invoice.id, 'ORIGINAL');
      if (action === 'download') saveBlob(blob, `${invoice.invoiceNumber}.pdf`);
      else printPdfBlob(blob);
    } catch (err) {
      notifyError(err);
    } finally {
      setPdfBusy(null);
    }
  };

  const runReceiptPdf = async (payment: Payment, action: 'download' | 'print') => {
    setReceiptBusy(payment.id);
    try {
      const blob = await fetchPaymentReceiptPdf(payment.id);
      if (action === 'download') saveBlob(blob, `Payment-Receipt-${invoice?.invoiceNumber}-${payment.paymentDate}.pdf`);
      else printPdfBlob(blob);
    } catch (err) {
      notifyError(err);
    } finally {
      setReceiptBusy(null);
    }
  };

  if (error) return <QueryError error={error} onRetry={() => void refetch()} />;
  if (isLoading || !invoice) {
    return (
      <>
        <PageHeader title="Invoice" />
        <Skeleton variant="rounded" height={480} />
      </>
    );
  }

  const cancelled = invoice.status === 'CANCELLED';
  const hasPayments = invoice.payments.length > 0 || invoice.amountPaid > 0;
  const canEdit = canWrite && !cancelled && !hasPayments;
  const canPay = canWrite && !cancelled && invoice.balanceAmount > 0;

  return (
    <>
      <PageHeader
        title={`Invoice ${invoice.invoiceNumber}`}
        subtitle={`${invoice.companyName} · FY ${invoice.financialYear}`}
        actions={
          <>
            <Button variant="outlined" startIcon={<PreviewIcon />} onClick={() => setPreviewOpen(true)}>
              Preview PDF
            </Button>
            <Button variant="outlined" startIcon={<DownloadIcon />} disabled={pdfBusy !== null} onClick={() => void runPdf('download')}>
              Download PDF
            </Button>
            <Button variant="outlined" startIcon={<PrintIcon />} disabled={pdfBusy !== null} onClick={() => void runPdf('print')}>
              Print PDF
            </Button>
            {canPay && (
              <Button variant="contained" startIcon={<PaymentsIcon />} onClick={() => setPaymentOpen(true)}>
                Record Payment
              </Button>
            )}
            {canEdit && (
              <Button variant="outlined" startIcon={<EditIcon />} component={RouterLink} to={`/invoices/${invoice.id}/edit`}>
                Edit
              </Button>
            )}
            {isAdmin && !cancelled && (
              <Tooltip title={hasPayments ? 'Delete the payments before cancelling this invoice' : ''}>
                <span>
                  <Button variant="outlined" color="error" startIcon={<CancelIcon />} disabled={hasPayments} onClick={() => setCancelOpen(true)}>
                    Cancel invoice
                  </Button>
                </span>
              </Tooltip>
            )}
          </>
        }
      />

      {cancelled && (
        <Alert severity="warning" sx={{ mb: 2 }}>
          This invoice has been cancelled and is excluded from reports and the dashboard.
        </Alert>
      )}
      {canWrite && !cancelled && hasPayments && (
        <Alert severity="info" sx={{ mb: 2 }}>
          Editing is disabled because payments are recorded against this invoice.
        </Alert>
      )}

      <Card sx={{ mb: 2 }}>
        <CardContent>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, mb: 2, flexWrap: 'wrap' }}>
            <StatusChip status={invoice.status} size="medium" />
            <Chip variant="outlined" label={invoice.interState ? 'Inter-state (IGST)' : 'Intra-state (CGST+SGST)'} />
            {invoice.reverseCharge && <Chip variant="outlined" color="warning" label="Reverse charge: Y" />}
          </Box>
          <Grid container spacing={2}>
            <Grid item xs={6} md={3}><Field label="Invoice number" value={invoice.invoiceNumber} /></Grid>
            <Grid item xs={6} md={3}><Field label="Invoice date" value={formatDate(invoice.invoiceDate)} /></Grid>
            <Grid item xs={6} md={3}><Field label="Due date" value={formatDate(invoice.dueDate)} /></Grid>
            <Grid item xs={6} md={3}><Field label="Place of supply" value={invoice.placeOfSupply} /></Grid>
            <Grid item xs={6} md={3}><Field label="Customer" value={invoice.customerName} /></Grid>
            <Grid item xs={6} md={3}><Field label="Vehicle number" value={invoice.vehicleNumber} /></Grid>
            <Grid item xs={6} md={3}><Field label="PO number" value={invoice.poNumber} /></Grid>
            <Grid item xs={6} md={3}><Field label="Challan number" value={invoice.challanNumber} /></Grid>
          </Grid>
        </CardContent>
      </Card>

      <Grid container spacing={2} sx={{ mb: 2 }}>
        <Grid item xs={12} md={6}>
          <PartyCard title="Bill To" party={invoice.billTo} />
        </Grid>
        <Grid item xs={12} md={6}>
          <PartyCard title="Ship To" party={invoice.shipTo} />
        </Grid>
      </Grid>

      <Card sx={{ mb: 2 }}>
        <CardContent>
          <Typography variant="h6" component="h2" gutterBottom>
            Items
          </Typography>
          <InvoiceItemsReadonly items={invoice.items} />
          <InvoiceTotalsPanel totals={invoice} amountInWords={invoice.amountInWords} />
          {invoice.notes && (
            <Box sx={{ mt: 2 }}>
              <Field label="Notes" value={invoice.notes} />
            </Box>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardContent>
          <Box sx={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 1, mb: 1 }}>
            <Typography variant="h6" component="h2">
              Payments
            </Typography>
            <Typography variant="body2">
              Paid <strong>{formatMoney(invoice.amountPaid)}</strong> · Balance <strong>{formatMoney(invoice.balanceAmount)}</strong>
            </Typography>
          </Box>
          <TableContainer>
            <Table size="small" aria-label="Payment history">
              <TableHead>
                <TableRow>
                  <TableCell>Date</TableCell>
                  <TableCell>Mode</TableCell>
                  <TableCell>UTR / Cheque</TableCell>
                  <TableCell align="right">Amount (₹)</TableCell>
                  <TableCell align="right">Balance after (₹)</TableCell>
                  <TableCell>Remarks</TableCell>
                  <TableCell>Recorded by</TableCell>
                  <TableCell align="right">Receipt actions</TableCell>
                  {canWrite && <TableCell align="right">Actions</TableCell>}
                </TableRow>
              </TableHead>
              <TableBody>
                {invoice.payments.map((p) => (
                  <TableRow key={p.id}>
                    <TableCell sx={{ whiteSpace: 'nowrap' }}>{formatDate(p.paymentDate)}</TableCell>
                    <TableCell>{p.mode}</TableCell>
                    <TableCell>{p.utrNumber || p.chequeNumber || '—'}</TableCell>
                    <TableCell align="right">{formatAmount(p.amount)}</TableCell>
                    <TableCell align="right">{formatAmount(p.balanceAfter)}</TableCell>
                    <TableCell>{p.remarks || '—'}</TableCell>
                    <TableCell>{p.createdBy || '—'}</TableCell>
                    <TableCell align="right" sx={{ whiteSpace: 'nowrap' }}>
                      <Tooltip title="Preview payment receipt">
                        <IconButton size="small" aria-label="Preview payment receipt" onClick={() => setReceiptPreview({ id: p.id, label: `Payment receipt ${formatAmount(p.amount)} - ${invoice.invoiceNumber}` })}>
                          <PreviewIcon fontSize="small" />
                        </IconButton>
                      </Tooltip>
                      <Tooltip title="Download payment receipt">
                        <IconButton size="small" aria-label="Download payment receipt" disabled={receiptBusy === p.id} onClick={() => void runReceiptPdf(p, 'download')}>
                          <DownloadIcon fontSize="small" />
                        </IconButton>
                      </Tooltip>
                      <Tooltip title="Print payment receipt">
                        <IconButton size="small" aria-label="Print payment receipt" disabled={receiptBusy === p.id} onClick={() => void runReceiptPdf(p, 'print')}>
                          <PrintIcon fontSize="small" />
                        </IconButton>
                      </Tooltip>
                    </TableCell>
                    {canWrite && (
                      <TableCell align="right">
                        <Tooltip title="Delete payment">
                          <IconButton size="small" color="error" aria-label="Delete payment" onClick={() => setPaymentToDelete(p)}>
                            <DeleteIcon fontSize="small" />
                          </IconButton>
                        </Tooltip>
                      </TableCell>
                    )}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
          {invoice.payments.length === 0 && (
            <Typography variant="body2" color="text.secondary" sx={{ py: 3, textAlign: 'center' }}>
              No payments recorded yet.
            </Typography>
          )}
        </CardContent>
      </Card>

      <PdfPreviewDialog open={previewOpen} invoiceId={invoice.id} invoiceNumber={invoice.invoiceNumber} onClose={() => setPreviewOpen(false)} />
      <PaymentReceiptPreviewDialog open={receiptPreview !== null} paymentId={receiptPreview?.id ?? null} receiptLabel={receiptPreview?.label ?? 'Payment receipt'} onClose={() => setReceiptPreview(null)} />
      <PaymentDialog open={paymentOpen} invoiceId={invoice.id} balance={invoice.balanceAmount} onClose={() => setPaymentOpen(false)} />
      <ConfirmDialog
        open={cancelOpen}
        title="Cancel invoice"
        message={`Cancel invoice ${invoice.invoiceNumber}? This cannot be undone and the invoice number will not be reused.`}
        confirmLabel="Cancel invoice"
        loading={cancel.isPending}
        onClose={() => setCancelOpen(false)}
        onConfirm={() => cancel.mutate()}
      />
      <ConfirmDialog
        open={!!paymentToDelete}
        title="Delete payment"
        message={`Delete the payment of ${formatMoney(paymentToDelete?.amount)}? The invoice status will be recalculated.`}
        confirmLabel="Delete"
        loading={removePayment.isPending}
        onClose={() => setPaymentToDelete(null)}
        onConfirm={() => paymentToDelete && removePayment.mutate(paymentToDelete.id)}
      />
    </>
  );
}
