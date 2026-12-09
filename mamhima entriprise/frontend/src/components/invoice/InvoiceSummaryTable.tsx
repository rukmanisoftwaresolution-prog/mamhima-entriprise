import { Table, TableBody, TableCell, TableContainer, TableHead, TableRow } from '@mui/material';
import { useNavigate } from 'react-router-dom';
import type { InvoiceSummary } from '../../types/api';
import { formatDate } from '../../utils/dates';
import { formatAmount } from '../../utils/format';
import { EmptyState, TableSkeletonRows } from '../common/EmptyState';
import StatusChip from '../common/StatusChip';

interface Props {
  rows?: InvoiceSummary[];
  loading?: boolean;
  detailed?: boolean;
  emptyTitle?: string;
}

export default function InvoiceSummaryTable({ rows, loading, detailed = false, emptyTitle = 'No invoices found' }: Props) {
  const navigate = useNavigate();
  const columns = detailed ? 10 : 6;

  return (
    <>
      <TableContainer>
        <Table size="small" aria-label="Invoices">
          <TableHead>
            <TableRow>
              <TableCell>Invoice No.</TableCell>
              <TableCell>Date</TableCell>
              {detailed && <TableCell>Due</TableCell>}
              <TableCell>Customer</TableCell>
              {detailed && <TableCell>GSTIN</TableCell>}
              {detailed && <TableCell>Vehicle</TableCell>}
              <TableCell align="right">Total (₹)</TableCell>
              {detailed && <TableCell align="right">Paid (₹)</TableCell>}
              <TableCell align="right">Balance (₹)</TableCell>
              <TableCell>Status</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {loading ? (
              <TableSkeletonRows columns={columns} />
            ) : (
              rows?.map((inv) => (
                <TableRow key={inv.id} hover sx={{ cursor: 'pointer' }} onClick={() => navigate(`/invoices/${inv.id}`)}>
                  <TableCell sx={{ fontWeight: 600, whiteSpace: 'nowrap' }}>{inv.invoiceNumber}</TableCell>
                  <TableCell sx={{ whiteSpace: 'nowrap' }}>{formatDate(inv.invoiceDate)}</TableCell>
                  {detailed && <TableCell sx={{ whiteSpace: 'nowrap' }}>{formatDate(inv.dueDate)}</TableCell>}
                  <TableCell>{inv.customerName}</TableCell>
                  {detailed && <TableCell>{inv.customerGstin ?? '—'}</TableCell>}
                  {detailed && <TableCell>{inv.vehicleNumber ?? '—'}</TableCell>}
                  <TableCell align="right">{formatAmount(inv.grandTotal)}</TableCell>
                  {detailed && <TableCell align="right">{formatAmount(inv.amountPaid)}</TableCell>}
                  <TableCell align="right">{formatAmount(inv.balanceAmount)}</TableCell>
                  <TableCell>
                    <StatusChip status={inv.status} />
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </TableContainer>
      {!loading && rows?.length === 0 && <EmptyState title={emptyTitle} />}
    </>
  );
}
