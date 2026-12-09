import { Chip, type ChipProps } from '@mui/material';
import type { InvoiceStatus } from '../../types/api';
import { statusLabel } from '../../utils/format';

const COLORS: Record<InvoiceStatus, ChipProps['color']> = {
  PENDING: 'warning',
  PARTIAL_PAID: 'info',
  PAID: 'success',
  CANCELLED: 'default',
};

export default function StatusChip({ status, size = 'small' }: { status: InvoiceStatus; size?: ChipProps['size'] }) {
  return <Chip size={size} label={statusLabel(status)} color={COLORS[status]} variant={status === 'CANCELLED' ? 'outlined' : 'filled'} />;
}
