import { Card, Skeleton, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, Typography } from '@mui/material';
import type { ReportCell, ReportColumn, ReportTable } from '../../types/api';
import { formatDate } from '../../utils/dates';
import { formatAmount, formatNumber } from '../../utils/format';
import { EmptyState } from '../../components/common/EmptyState';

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
  if (loading) return <Skeleton variant="rounded" height={320} />;
  if (!report) return null;

  return (
    <Card>
      <Typography variant="h6" component="h2" sx={{ p: 2, pb: 1 }}>
        {report.title}
      </Typography>
      <TableContainer sx={{ maxHeight: '65vh' }}>
        <Table size="small" stickyHeader aria-label={report.title}>
          <TableHead>
            <TableRow>
              {report.columns.map((c) => (
                <TableCell key={c.key} align={alignOf(c.type)}>
                  {c.label}
                </TableCell>
              ))}
            </TableRow>
          </TableHead>
          <TableBody>
            {report.rows.map((row, index) => (
              <TableRow key={index} hover>
                {report.columns.map((c) => (
                  <TableCell key={c.key} align={alignOf(c.type)} sx={{ whiteSpace: c.type === 'text' ? 'normal' : 'nowrap' }}>
                    {formatCell(row[c.key], c.type)}
                  </TableCell>
                ))}
              </TableRow>
            ))}
            {report.totals && report.rows.length > 0 && (
              <TableRow sx={{ '& td': { fontWeight: 700, bgcolor: 'action.hover', position: 'sticky', bottom: 0 } }}>
                {report.columns.map((c, i) => {
                  const total = report.totals?.[c.key];
                  const hasTotal = total !== null && total !== undefined && total !== '';
                  return (
                    <TableCell key={c.key} align={alignOf(c.type)}>
                      {hasTotal ? formatCell(total, c.type) : i === 0 ? 'Total' : ''}
                    </TableCell>
                  );
                })}
              </TableRow>
            )}
          </TableBody>
        </Table>
      </TableContainer>
      {report.rows.length === 0 && <EmptyState title="No data for the selected filters" />}
    </Card>
  );
}
