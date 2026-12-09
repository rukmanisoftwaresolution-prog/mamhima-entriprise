import { Box, Table, TableBody, TableCell, TableContainer, TableHead, TableRow } from '@mui/material';
import type { InvoiceItem } from '../../types/api';
import { formatAmount, formatNumber } from '../../utils/format';

const cell = { border: 1, borderColor: 'divider', px: 1, py: 0.75 } as const;

export const ITEM_HEADERS = [
  'S.N.',
  'Description of Goods',
  'HSN/SAC',
  'Qty',
  'Unit',
  'Rate',
  'Discount %',
  'Taxable Amount',
  'CGST %',
  'CGST Amount',
  'SGST %',
  'SGST Amount',
  'IGST %',
  'IGST Amount',
  'Total Amount',
];

export default function InvoiceItemsReadonly({ items }: { items: InvoiceItem[] }) {
  return (
    <TableContainer sx={{ border: 1, borderColor: 'divider', borderRadius: 1 }}>
      <Table size="small" sx={{ minWidth: 1250 }} aria-label="Invoice items">
        <TableHead>
          <TableRow>
            {ITEM_HEADERS.map((h, i) => (
              <TableCell key={h} sx={cell} align={i <= 2 || i === 4 ? 'left' : 'right'}>
                {h}
              </TableCell>
            ))}
          </TableRow>
        </TableHead>
        <TableBody>
          {items.map((it, index) => (
            <TableRow key={it.id}>
              <TableCell sx={cell}>{it.lineNo ?? index + 1}</TableCell>
              <TableCell sx={cell}>
                <Box sx={{ minWidth: 200 }}>{it.description}</Box>
              </TableCell>
              <TableCell sx={cell}>{it.hsnSac ?? ''}</TableCell>
              <TableCell sx={cell} align="right">{formatNumber(it.quantity)}</TableCell>
              <TableCell sx={cell}>{it.unit}</TableCell>
              <TableCell sx={cell} align="right">{formatAmount(it.rate)}</TableCell>
              <TableCell sx={cell} align="right">{formatNumber(it.discountPercent)}</TableCell>
              <TableCell sx={cell} align="right">{formatAmount(it.taxableAmount)}</TableCell>
              <TableCell sx={cell} align="right">{formatNumber(it.cgstRate)}</TableCell>
              <TableCell sx={cell} align="right">{formatAmount(it.cgstAmount)}</TableCell>
              <TableCell sx={cell} align="right">{formatNumber(it.sgstRate)}</TableCell>
              <TableCell sx={cell} align="right">{formatAmount(it.sgstAmount)}</TableCell>
              <TableCell sx={cell} align="right">{formatNumber(it.igstRate)}</TableCell>
              <TableCell sx={cell} align="right">{formatAmount(it.igstAmount)}</TableCell>
              <TableCell sx={{ ...cell, fontWeight: 700 }} align="right">{formatAmount(it.totalAmount)}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </TableContainer>
  );
}
