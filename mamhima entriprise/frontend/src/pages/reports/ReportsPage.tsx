import { useState } from 'react';
import { Box, Button, Card, CardContent, Grid, MenuItem, Tab, Tabs, TextField } from '@mui/material';
import FileDownloadIcon from '@mui/icons-material/FileDownload';
import PictureAsPdfIcon from '@mui/icons-material/PictureAsPdf';
import { useMutation, useQuery } from '@tanstack/react-query';
import { exportReport, getReport } from '../../api/reports';
import PageHeader from '../../components/common/PageHeader';
import QueryError from '../../components/common/QueryError';
import CustomerAutocomplete from '../../components/invoice/CustomerAutocomplete';
import { useAuth } from '../../context/AuthContext';
import { useNotify } from '../../context/NotifyContext';
import type { Customer, InvoiceStatus, ReportParams, ReportPeriod, ReportType } from '../../types/api';
import { currentFinancialYear } from '../../utils/dates';
import { saveBlob } from '../../utils/pdfActions';
import ReportTableView from './ReportTableView';

const REPORTS: { type: ReportType; label: string; customerFilter: boolean; statusFilter?: boolean }[] = [
  { type: 'sales', label: 'Sales', customerFilter: true },
  { type: 'customer-revenue', label: 'Customer-wise Revenue', customerFilter: false },
  { type: 'outstanding', label: 'Outstanding', customerFilter: true },
  { type: 'gst', label: 'GST Report', customerFilter: true },
  { type: 'invoice-register', label: 'Invoice Register', customerFilter: true, statusFilter: true },
  { type: 'payment-register', label: 'Payment Register', customerFilter: true },
];

const PERIODS: ReportPeriod[] = ['DAILY', 'WEEKLY', 'MONTHLY', 'YEARLY'];
const STATUSES: InvoiceStatus[] = ['PENDING', 'PARTIAL_PAID', 'PAID', 'CANCELLED'];

export default function ReportsPage() {
  const { canWrite } = useAuth();
  const { notifyError } = useNotify();
  const fy = currentFinancialYear();
  const [tab, setTab] = useState(0);
  const [from, setFrom] = useState(fy.from);
  const [to, setTo] = useState(fy.to);
  const [period, setPeriod] = useState<ReportPeriod>('MONTHLY');
  const [customer, setCustomer] = useState<Customer | null>(null);
  const [status, setStatus] = useState<InvoiceStatus | ''>('');

  const def = REPORTS[tab];
  const params: ReportParams = {
    from: from || undefined,
    to: to || undefined,
    period: def.type === 'sales' ? period : undefined,
    customerId: def.customerFilter && customer?.id ? customer.id : undefined,
    status: def.statusFilter ? status : undefined,
  };

  const report = useQuery({
    queryKey: ['reports', def.type, params],
    queryFn: () => getReport(def.type, params),
  });

  const exporter = useMutation({
    mutationFn: async (format: 'xlsx' | 'pdf') => {
      const blob = await exportReport(def.type, format, params);
      saveBlob(blob, `${def.type}-report_${from || 'start'}_to_${to || 'end'}.${format}`);
    },
    onError: notifyError,
  });

  const invalidRange = !!from && !!to && from > to;

  return (
    <>
      <PageHeader
        title="Reports"
        subtitle="Defaults to the current financial year (1 April – 31 March)"
        actions={
          <>
            <Button
              variant="outlined"
              startIcon={<FileDownloadIcon />}
              disabled={exporter.isPending || invalidRange}
              onClick={() => exporter.mutate('xlsx')}
            >
              Export Excel
            </Button>
            <Button
              variant="outlined"
              startIcon={<PictureAsPdfIcon />}
              disabled={exporter.isPending || invalidRange}
              onClick={() => exporter.mutate('pdf')}
            >
              Export PDF
            </Button>
          </>
        }
      />
      <Card sx={{ mb: 2 }}>
        <Tabs value={tab} onChange={(_, v: number) => setTab(v)} variant="scrollable" scrollButtons="auto" aria-label="Report type">
          {REPORTS.map((r) => (
            <Tab key={r.type} label={r.label} />
          ))}
        </Tabs>
        <CardContent>
          <Grid container spacing={2}>
            <Grid item xs={6} md={2}>
              <TextField label="From" type="date" value={from} onChange={(e) => setFrom(e.target.value)} InputLabelProps={{ shrink: true }} error={invalidRange} />
            </Grid>
            <Grid item xs={6} md={2}>
              <TextField
                label="To"
                type="date"
                value={to}
                onChange={(e) => setTo(e.target.value)}
                InputLabelProps={{ shrink: true }}
                error={invalidRange}
                helperText={invalidRange ? 'Must be after From' : undefined}
              />
            </Grid>
            {def.type === 'sales' && (
              <Grid item xs={12} sm={4} md={2}>
                <TextField select label="Period" value={period} onChange={(e) => setPeriod(e.target.value as ReportPeriod)}>
                  {PERIODS.map((p) => (
                    <MenuItem key={p} value={p}>
                      {p.charAt(0) + p.slice(1).toLowerCase()}
                    </MenuItem>
                  ))}
                </TextField>
              </Grid>
            )}
            {def.statusFilter && (
              <Grid item xs={12} sm={4} md={2}>
                <TextField select label="Status" value={status} onChange={(e) => setStatus(e.target.value as InvoiceStatus | '')}>
                  <MenuItem value="">All</MenuItem>
                  {STATUSES.map((s) => (
                    <MenuItem key={s} value={s}>
                      {s.replace('_', ' ')}
                    </MenuItem>
                  ))}
                </TextField>
              </Grid>
            )}
            {def.customerFilter && canWrite && (
              <Grid item xs={12} md={4}>
                <Box>
                  <CustomerAutocomplete value={customer} onChange={setCustomer} label="Customer (optional)" />
                </Box>
              </Grid>
            )}
          </Grid>
        </CardContent>
      </Card>
      {report.error ? (
        <QueryError error={report.error} onRetry={() => void report.refetch()} />
      ) : (
        <ReportTableView report={report.data} loading={report.isLoading} />
      )}
    </>
  );
}
