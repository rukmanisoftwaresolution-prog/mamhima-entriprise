import { useEffect, useState, type FormEvent } from 'react';
import { Box, Button, Card, CardContent, Grid, MenuItem, TablePagination, TextField } from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import SearchIcon from '@mui/icons-material/Search';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { Link as RouterLink, useSearchParams } from 'react-router-dom';
import { listInvoices } from '../../api/invoices';
import PageHeader from '../../components/common/PageHeader';
import QueryError from '../../components/common/QueryError';
import InvoiceSummaryTable from '../../components/invoice/InvoiceSummaryTable';
import { useAuth } from '../../context/AuthContext';
import type { InvoiceStatus } from '../../types/api';

interface Draft {
  invoiceNumber: string;
  customerName: string;
  gstNumber: string;
  vehicleNumber: string;
  from: string;
  to: string;
  status: InvoiceStatus | '';
}

const STATUSES: InvoiceStatus[] = ['PENDING', 'PARTIAL_PAID', 'PAID', 'CANCELLED'];
const KEYS: (keyof Draft)[] = ['invoiceNumber', 'customerName', 'gstNumber', 'vehicleNumber', 'from', 'to', 'status'];

function draftFromParams(params: URLSearchParams): Draft {
  const status = params.get('status');
  return {
    invoiceNumber: params.get('invoiceNumber') ?? '',
    customerName: params.get('customerName') ?? '',
    gstNumber: params.get('gstNumber') ?? '',
    vehicleNumber: params.get('vehicleNumber') ?? '',
    from: params.get('from') ?? '',
    to: params.get('to') ?? '',
    status: STATUSES.includes(status as InvoiceStatus) ? (status as InvoiceStatus) : '',
  };
}

export default function InvoicesPage() {
  const { canWrite } = useAuth();
  const [params, setParams] = useSearchParams();
  const applied = draftFromParams(params);
  const [draft, setDraft] = useState<Draft>(applied);
  const [page, setPage] = useState(0);
  const [size, setSize] = useState(20);

  const search = params.toString();
  useEffect(() => {
    setDraft(draftFromParams(new URLSearchParams(search)));
    setPage(0);
  }, [search]);

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['invoices', 'list', search, page, size],
    queryFn: () => listInvoices({ ...applied, page, size }),
    placeholderData: keepPreviousData,
  });

  const set = (key: keyof Draft, value: string) => setDraft((d) => ({ ...d, [key]: value }));

  const apply = (e: FormEvent) => {
    e.preventDefault();
    const next = new URLSearchParams();
    KEYS.forEach((k) => {
      const v = draft[k].trim();
      if (v) next.set(k, v);
    });
    setParams(next);
  };

  const clear = () => setParams(new URLSearchParams());

  return (
    <>
      <PageHeader
        title="Invoices"
        subtitle="Search by invoice number, customer, GST number, vehicle number, date or status"
        actions={
          canWrite && (
            <Button variant="contained" startIcon={<AddIcon />} component={RouterLink} to="/invoices/new">
              New invoice
            </Button>
          )
        }
      />
      <Card sx={{ mb: 2 }}>
        <CardContent>
          <Box component="form" onSubmit={apply} role="search" aria-label="Invoice filters">
            <Grid container spacing={2}>
              <Grid item xs={12} sm={6} md={3}>
                <TextField label="Invoice number" value={draft.invoiceNumber} onChange={(e) => set('invoiceNumber', e.target.value)} />
              </Grid>
              <Grid item xs={12} sm={6} md={3}>
                <TextField label="Customer name" value={draft.customerName} onChange={(e) => set('customerName', e.target.value)} />
              </Grid>
              <Grid item xs={12} sm={6} md={3}>
                <TextField label="GST number" value={draft.gstNumber} onChange={(e) => set('gstNumber', e.target.value)} />
              </Grid>
              <Grid item xs={12} sm={6} md={3}>
                <TextField label="Vehicle number" value={draft.vehicleNumber} onChange={(e) => set('vehicleNumber', e.target.value)} />
              </Grid>
              <Grid item xs={6} md={3}>
                <TextField label="From date" type="date" value={draft.from} onChange={(e) => set('from', e.target.value)} InputLabelProps={{ shrink: true }} />
              </Grid>
              <Grid item xs={6} md={3}>
                <TextField label="To date" type="date" value={draft.to} onChange={(e) => set('to', e.target.value)} InputLabelProps={{ shrink: true }} />
              </Grid>
              <Grid item xs={12} sm={6} md={3}>
                <TextField select label="Status" value={draft.status} onChange={(e) => set('status', e.target.value)}>
                  <MenuItem value="">All</MenuItem>
                  {STATUSES.map((s) => (
                    <MenuItem key={s} value={s}>
                      {s.replace('_', ' ')}
                    </MenuItem>
                  ))}
                </TextField>
              </Grid>
              <Grid item xs={12} sm={6} md={3} sx={{ display: 'flex', gap: 1 }}>
                <Button type="submit" variant="contained" startIcon={<SearchIcon />} fullWidth>
                  Search
                </Button>
                <Button onClick={clear} fullWidth>
                  Clear
                </Button>
              </Grid>
            </Grid>
          </Box>
        </CardContent>
      </Card>
      {error ? (
        <QueryError error={error} onRetry={() => void refetch()} />
      ) : (
        <Card>
          <InvoiceSummaryTable rows={data?.content} loading={isLoading} detailed />
          <TablePagination
            component="div"
            count={data?.totalElements ?? 0}
            page={data?.page ?? page}
            rowsPerPage={size}
            rowsPerPageOptions={[10, 20, 50, 100]}
            onPageChange={(_, p) => setPage(p)}
            onRowsPerPageChange={(e) => {
              setSize(Number(e.target.value));
              setPage(0);
            }}
          />
        </Card>
      )}
    </>
  );
}
