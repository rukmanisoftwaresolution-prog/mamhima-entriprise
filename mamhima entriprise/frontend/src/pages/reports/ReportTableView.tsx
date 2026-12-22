import { useState } from 'react';
import { Card, IconButton, Skeleton, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, Tooltip, Typography } from '@mui/material';
import PreviewIcon from '@mui/icons-material/PictureAsPdfOutlined';
import type { ReportCell, ReportColumn, ReportTable } from '../../types/api';
import { formatDate } from '../../utils/dates';
import { formatAmount, formatNumber } from '../../utils/format';
import { EmptyState } from '../../components/common/EmptyState';
import PaymentReceiptPreviewDialog from '../../components/invoice/PaymentReceiptPreviewDialog';

function formatCell(value: ReportCell, type: ReportColumn['type']): string {
  if (value === null || value === undefined || value === '') return type === 'text' ? '' : '—';
  switch (type) {
    case 'money':
      return typeof value === 'number' ? `₹ ${formatAmount(value)}` : String(value);
    case 'number':
      return typeof value === 'number' ? formatNumber(value) : String(value);
    case 'date':
      return formatDate(String(value));
    default:
      return String(value);
  }
}

const alignOf = (type: ReportColumn['type']): 'left' | 'right' => (type === 'money' || type === 'number' ? 'right' : 'left');

export default function ReportTableView({ report, loading }: { report?: ReportTable; loading: boolean }) {
  const [receiptPreview, setReceiptPreview] = useState<{ id: number; label: string } | null>(null);
  if (loading) return <Skeleton variant="rounded" height={320} />;
  if (!report) return null;
  const paymentRegister = report.title === 'Payment Register';
  const columns = report.columns.filter((column) => column.key !== '_paymentId');

  return (
    <>
    <Card>
      <Typography variant="h6" component="h2" sx={{ p: 2, pb: 1 }}>
        {report.title}
      </Typography>
      <TableContainer sx={{ maxHeight: '65vh' }}>
        <Table size="small" stickyHeader aria-label={report.title}>
          <TableHead>
            <TableRow>
              {columns.map((c) => (
                <TableCell key={c.key} align={alignOf(c.type)}>
                  {c.label}
                </TableCell>
              ))}
              {paymentRegister && <TableCell align="right">Receipt</TableCell>}
            </TableRow>
          </TableHead>
          <TableBody>
            {report.rows.map((row, index) => (
              <TableRow key={index} hover>
                {columns.map((c) => (
                  <TableCell key={c.key} align={alignOf(c.type)} sx={{ whiteSpace: c.type === 'text' ? 'normal' : 'nowrap' }}>
                    {formatCell(row[c.key], c.type)}
                  </TableCell>
                ))}
                {paymentRegister && (
                  <TableCell align="right">
                    <Tooltip title="Preview payment receipt">
                      <IconButton size="small" aria-label="Preview payment receipt" onClick={() => setReceiptPreview({
                        id: Number(row._paymentId),
                        label: `Payment receipt ${String(row.invoiceNumber ?? '')}`,
                      })}>
                        <PreviewIcon fontSize="small" />
                      </IconButton>
                    </Tooltip>
                  </TableCell>
                )}
              </TableRow>
            ))}
            {report.totals && report.rows.length > 0 && (
              <TableRow sx={{ '& td': { fontWeight: 700, bgcolor: 'action.hover', position: 'sticky', bottom: 0 } }}>
                {columns.map((c, i) => {
                  const total = report.totals?.[c.key];
                  const hasTotal = total !== null && total !== undefined && total !== '';
                  return (
                    <TableCell key={c.key} align={alignOf(c.type)}>
                      {hasTotal ? formatCell(total, c.type) : i === 0 ? 'Total' : ''}
                    </TableCell>
                  );
                })}
                {paymentRegister && <TableCell />}
              </TableRow>
            )}
          </TableBody>
        </Table>
      </TableContainer>
      {report.rows.length === 0 && <EmptyState title="No data for the selected filters" />}
    </Card>
    <PaymentReceiptPreviewDialog open={receiptPreview !== null} paymentId={receiptPreview?.id ?? null} receiptLabel={receiptPreview?.label ?? 'Payment receipt'} onClose={() => setReceiptPreview(null)} />
    </>
  );
}
