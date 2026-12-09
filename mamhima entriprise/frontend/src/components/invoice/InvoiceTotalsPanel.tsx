import { Box, Grid, Paper, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, Typography } from '@mui/material';
import type { InvoiceTotals } from '../../utils/invoiceCalc';
import { formatAmount, formatNumber } from '../../utils/format';

interface Props {
  totals: InvoiceTotals;
  amountInWords: string;
}

const cellSx = { border: 1, borderColor: 'divider' } as const;

export default function InvoiceTotalsPanel({ totals, amountInWords }: Props) {
  const rows: [string, number, boolean?][] = [
    ['Total taxable', totals.totalTaxable],
    ['Total discount', totals.totalDiscount],
    ['CGST', totals.totalCgst],
    ['SGST', totals.totalSgst],
    ['IGST', totals.totalIgst],
    ['Total tax', totals.totalTax],
    ['Round off', totals.roundOff],
  ];

  return (
    <Grid container spacing={2} sx={{ mt: 0.5 }}>
      <Grid item xs={12} md={7}>
        <Typography variant="subtitle2" gutterBottom>
          Tax summary
        </Typography>
        <TableContainer component={Paper} variant="outlined">
          <Table size="small" aria-label="Tax summary">
            <TableHead>
              <TableRow>
                <TableCell sx={cellSx}>GST %</TableCell>
                <TableCell sx={cellSx} align="right">Qty</TableCell>
                <TableCell sx={cellSx} align="right">Taxable</TableCell>
                <TableCell sx={cellSx} align="right">CGST</TableCell>
                <TableCell sx={cellSx} align="right">SGST</TableCell>
                <TableCell sx={cellSx} align="right">IGST</TableCell>
                <TableCell sx={cellSx} align="right">Total tax</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {totals.taxSummary.map((r) => (
                <TableRow key={r.gstRate}>
                  <TableCell sx={cellSx}>{formatNumber(r.gstRate)}%</TableCell>
                  <TableCell sx={cellSx} align="right">{formatNumber(r.quantity)}</TableCell>
                  <TableCell sx={cellSx} align="right">{formatAmount(r.taxableAmount)}</TableCell>
                  <TableCell sx={cellSx} align="right">{formatAmount(r.cgstAmount)}</TableCell>
                  <TableCell sx={cellSx} align="right">{formatAmount(r.sgstAmount)}</TableCell>
                  <TableCell sx={cellSx} align="right">{formatAmount(r.igstAmount)}</TableCell>
                  <TableCell sx={cellSx} align="right">{formatAmount(r.totalTax)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
        <Box sx={{ mt: 2 }}>
          <Typography variant="caption" color="text.secondary">
            Amount in words
          </Typography>
          <Typography variant="body1" fontWeight={600}>
            {amountInWords}
          </Typography>
        </Box>
      </Grid>
      <Grid item xs={12} md={5}>
        <TableContainer component={Paper} variant="outlined">
          <Table size="small" aria-label="Invoice totals">
            <TableBody>
              {rows.map(([label, value]) => (
                <TableRow key={label}>
                  <TableCell sx={cellSx}>{label}</TableCell>
                  <TableCell sx={cellSx} align="right">{formatAmount(value)}</TableCell>
                </TableRow>
              ))}
              <TableRow sx={{ bgcolor: 'action.hover' }}>
                <TableCell sx={{ ...cellSx, fontWeight: 700, fontSize: '1rem' }}>Grand Total</TableCell>
                <TableCell sx={{ ...cellSx, fontWeight: 700, fontSize: '1rem' }} align="right">
                  ₹ {formatAmount(totals.grandTotal)}
                </TableCell>
              </TableRow>
            </TableBody>
          </Table>
        </TableContainer>
      </Grid>
    </Grid>
  );
}
