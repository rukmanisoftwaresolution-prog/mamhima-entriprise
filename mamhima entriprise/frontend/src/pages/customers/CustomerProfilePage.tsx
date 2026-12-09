import { useState } from 'react';
import { Box, Button, Card, CardContent, Divider, Grid, Skeleton, Typography } from '@mui/material';
import EditIcon from '@mui/icons-material/EditOutlined';
import DeleteIcon from '@mui/icons-material/DeleteOutline';
import AddIcon from '@mui/icons-material/Add';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link as RouterLink, useNavigate, useParams } from 'react-router-dom';
import { deleteCustomer, getCustomerProfile } from '../../api/customers';
import ConfirmDialog from '../../components/common/ConfirmDialog';
import PageHeader from '../../components/common/PageHeader';
import QueryError from '../../components/common/QueryError';
import InvoiceSummaryTable from '../../components/invoice/InvoiceSummaryTable';
import StatCard from '../../components/dashboard/StatCard';
import { useNotify } from '../../context/NotifyContext';
import type { Address } from '../../types/api';
import { formatMoney } from '../../utils/format';
import ReceiptIcon from '@mui/icons-material/ReceiptLong';
import RequestQuoteIcon from '@mui/icons-material/RequestQuote';
import PaymentsIcon from '@mui/icons-material/Payments';
import PendingActionsIcon from '@mui/icons-material/PendingActions';
import CustomerFormDialog from './CustomerFormDialog';

const formatAddress = (a?: Address): string => {
  if (!a) return '—';
  const parts = [a.line, a.city, a.district, a.state].filter(Boolean).join(', ');
  const full = a.pinCode ? `${parts} - ${a.pinCode}` : parts;
  return full || '—';
};

function Detail({ label, value }: { label: string; value?: string | number | null }) {
  return (
    <Box>
      <Typography variant="caption" color="text.secondary">
        {label}
      </Typography>
      <Typography variant="body2" sx={{ wordBreak: 'break-word' }}>
        {value === undefined || value === null || value === '' ? '—' : value}
      </Typography>
    </Box>
  );
}

export default function CustomerProfilePage() {
  const { id } = useParams();
  const customerId = Number(id);
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { notify, notifyError } = useNotify();
  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['customer-profile', customerId],
    queryFn: () => getCustomerProfile(customerId),
    enabled: Number.isFinite(customerId),
  });

  const remove = useMutation({
    mutationFn: () => deleteCustomer(customerId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['customers'] });
      notify('Customer deleted');
      navigate('/customers', { replace: true });
    },
    onError: (err) => {
      notifyError(err);
      setDeleteOpen(false);
    },
  });

  if (error) return <QueryError error={error} onRetry={() => void refetch()} />;

  const customer = data?.customer;
  const stats = [
    { label: 'Invoices', value: data ? String(data.invoiceCount) : undefined, icon: <ReceiptIcon />, color: '#1565c0' },
    { label: 'Total invoiced', value: data ? formatMoney(data.totalInvoiced) : undefined, icon: <RequestQuoteIcon />, color: '#5e35b1' },
    { label: 'Total received', value: data ? formatMoney(data.totalReceived) : undefined, icon: <PaymentsIcon />, color: '#2e7d32' },
    { label: 'Outstanding', value: data ? formatMoney(data.outstanding) : undefined, icon: <PendingActionsIcon />, color: '#ef6c00' },
  ];

  return (
    <>
      <PageHeader
        title={customer?.customerName ?? 'Customer'}
        subtitle={customer ? `${customer.customerCode}${customer.companyName ? ` · ${customer.companyName}` : ''}` : undefined}
        actions={
          <>
            <Button startIcon={<AddIcon />} variant="contained" component={RouterLink} to={`/invoices/new?customerId=${customerId}`}>
              New invoice
            </Button>
            <Button startIcon={<EditIcon />} variant="outlined" onClick={() => setEditOpen(true)} disabled={!customer}>
              Edit
            </Button>
            <Button startIcon={<DeleteIcon />} variant="outlined" color="error" onClick={() => setDeleteOpen(true)} disabled={!customer}>
              Delete
            </Button>
          </>
        }
      />
      <Grid container spacing={2} sx={{ mb: 2 }}>
        {stats.map((s) => (
          <Grid item xs={12} sm={6} lg={3} key={s.label}>
            <StatCard {...s} loading={isLoading} />
          </Grid>
        ))}
      </Grid>

      <Card sx={{ mb: 2 }}>
        <CardContent>
          <Typography variant="h6" component="h2" gutterBottom>
            Details
          </Typography>
          {isLoading || !customer ? (
            <Skeleton variant="rounded" height={140} />
          ) : (
            <>
              <Grid container spacing={2}>
                <Grid item xs={6} md={3}><Detail label="GST number" value={customer.gstNumber} /></Grid>
                <Grid item xs={6} md={3}><Detail label="PAN" value={customer.panNumber} /></Grid>
                <Grid item xs={6} md={3}><Detail label="Contact person" value={customer.contactPerson} /></Grid>
                <Grid item xs={6} md={3}><Detail label="Email" value={customer.email} /></Grid>
                <Grid item xs={6} md={3}><Detail label="Mobile" value={customer.mobileNumber} /></Grid>
                <Grid item xs={6} md={3}><Detail label="Alternate mobile" value={customer.alternateMobileNumber} /></Grid>
                <Grid item xs={6} md={3}><Detail label="Credit limit" value={formatMoney(customer.creditLimit)} /></Grid>
                <Grid item xs={6} md={3}><Detail label="Credit days" value={customer.creditDays} /></Grid>
                <Grid item xs={6} md={3}><Detail label="Opening balance" value={formatMoney(customer.openingBalance)} /></Grid>
              </Grid>
              <Divider sx={{ my: 2 }} />
              <Grid container spacing={2}>
                <Grid item xs={12} md={6}><Detail label="Billing address" value={formatAddress(customer.billingAddress)} /></Grid>
                <Grid item xs={12} md={6}><Detail label="Shipping address" value={formatAddress(customer.shippingAddress)} /></Grid>
              </Grid>
            </>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardContent sx={{ pb: 0 }}>
          <Typography variant="h6" component="h2">
            Recent invoices
          </Typography>
        </CardContent>
        <InvoiceSummaryTable rows={data?.recentInvoices} loading={isLoading} emptyTitle="No invoices for this customer yet" />
      </Card>

      {customer && <CustomerFormDialog open={editOpen} customer={customer} onClose={() => setEditOpen(false)} />}
      <ConfirmDialog
        open={deleteOpen}
        title="Delete customer"
        message="Delete this customer? Customers with invoices cannot be deleted."
        confirmLabel="Delete"
        loading={remove.isPending}
        onClose={() => setDeleteOpen(false)}
        onConfirm={() => remove.mutate()}
      />
    </>
  );
}
