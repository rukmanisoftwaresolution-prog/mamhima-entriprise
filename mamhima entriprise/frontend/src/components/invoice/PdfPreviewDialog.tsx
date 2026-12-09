import { useEffect, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  IconButton,
  MenuItem,
  TextField,
  useMediaQuery,
  useTheme,
} from '@mui/material';
import CloseIcon from '@mui/icons-material/Close';
import DownloadIcon from '@mui/icons-material/Download';
import PrintIcon from '@mui/icons-material/Print';
import { fetchInvoicePdf } from '../../api/invoices';
import type { PdfCopy } from '../../types/api';
import { getErrorMessage } from '../../utils/errors';
import { printPdfBlob, saveBlob } from '../../utils/pdfActions';

interface Props {
  open: boolean;
  invoiceId: number;
  invoiceNumber: string;
  onClose: () => void;
}

const COPIES: { value: PdfCopy; label: string }[] = [
  { value: 'ORIGINAL', label: 'Original' },
  { value: 'DUPLICATE', label: 'Duplicate' },
  { value: 'TRIPLICATE', label: 'Triplicate' },
];

export default function PdfPreviewDialog({ open, invoiceId, invoiceNumber, onClose }: Props) {
  const theme = useTheme();
  const fullScreen = useMediaQuery(theme.breakpoints.down('sm'));
  const [copy, setCopy] = useState<PdfCopy>('ORIGINAL');
  const [blob, setBlob] = useState<Blob | null>(null);
  const [url, setUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return undefined;
    let cancelled = false;
    let objectUrl: string | null = null;
    setLoading(true);
    setError(null);
    setBlob(null);
    setUrl(null);
    fetchInvoicePdf(invoiceId, copy)
      .then((data) => {
        if (cancelled) return;
        objectUrl = URL.createObjectURL(data);
        setBlob(data);
        setUrl(objectUrl);
      })
      .catch((err: unknown) => {
        if (!cancelled) setError(getErrorMessage(err));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [open, invoiceId, copy]);

  return (
    <Dialog open={open} onClose={onClose} maxWidth="lg" fullScreen={fullScreen} PaperProps={{ sx: { height: { sm: '90vh' } } }}>
      <DialogTitle sx={{ display: 'flex', alignItems: 'center', gap: 2, flexWrap: 'wrap' }}>
        <Box sx={{ flexGrow: 1 }}>Invoice {invoiceNumber}</Box>
        <TextField
          select
          label="Copy"
          value={copy}
          onChange={(e) => setCopy(e.target.value as PdfCopy)}
          sx={{ width: 160 }}
        >
          {COPIES.map((c) => (
            <MenuItem key={c.value} value={c.value}>
              {c.label}
            </MenuItem>
          ))}
        </TextField>
        <IconButton aria-label="Close preview" onClick={onClose}>
          <CloseIcon />
        </IconButton>
      </DialogTitle>
      <DialogContent dividers sx={{ p: 0, display: 'flex', flexDirection: 'column', minHeight: 360 }}>
        {loading && (
          <Box sx={{ display: 'grid', placeItems: 'center', flexGrow: 1 }}>
            <CircularProgress aria-label="Loading PDF" />
          </Box>
        )}
        {error && (
          <Alert severity="error" sx={{ m: 2 }}>
            {error}
          </Alert>
        )}
        {url && <iframe title={`Invoice ${invoiceNumber} PDF`} src={url} style={{ border: 0, width: '100%', flexGrow: 1 }} />}
      </DialogContent>
      <DialogActions>
        <Button startIcon={<DownloadIcon />} disabled={!blob} onClick={() => blob && saveBlob(blob, `${invoiceNumber}.pdf`)}>
          Download PDF
        </Button>
        <Button startIcon={<PrintIcon />} disabled={!blob} onClick={() => blob && printPdfBlob(blob)}>
          Print PDF
        </Button>
        <Button variant="contained" onClick={onClose}>
          Close
        </Button>
      </DialogActions>
    </Dialog>
  );
}
