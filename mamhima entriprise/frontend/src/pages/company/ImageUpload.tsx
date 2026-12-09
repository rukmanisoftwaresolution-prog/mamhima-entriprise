import { useRef } from 'react';
import { Box, Button, Paper, Typography } from '@mui/material';
import DeleteIcon from '@mui/icons-material/DeleteOutline';
import UploadIcon from '@mui/icons-material/UploadFile';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { deleteCompanyImage, uploadCompanyImage, type CompanyImage } from '../../api/companies';
import { useNotify } from '../../context/NotifyContext';

const MAX_BYTES = 512 * 1024;

interface Props {
  companyId?: number;
  kind: CompanyImage;
  label: string;
  dataUrl?: string | null;
  editable: boolean;
}

export default function ImageUpload({ companyId, kind, label, dataUrl, editable }: Props) {
  const queryClient = useQueryClient();
  const { notify, notifyError } = useNotify();
  const inputRef = useRef<HTMLInputElement>(null);

  const refresh = () => queryClient.invalidateQueries({ queryKey: ['companies'] });

  const upload = useMutation({
    mutationFn: (file: File) => uploadCompanyImage(companyId as number, kind, file),
    onSuccess: () => {
      void refresh();
      notify(`${label} uploaded`);
    },
    onError: notifyError,
  });

  const remove = useMutation({
    mutationFn: () => deleteCompanyImage(companyId as number, kind),
    onSuccess: () => {
      void refresh();
      notify(`${label} removed`);
    },
    onError: notifyError,
  });

  const onFile = (file: File | undefined) => {
    if (inputRef.current) inputRef.current.value = '';
    if (!file) return;
    if (file.type !== 'image/png' && file.type !== 'image/jpeg') {
      notify('Only PNG or JPEG images are allowed.', 'error');
      return;
    }
    if (file.size > MAX_BYTES) {
      notify('The image must be 512 KB or smaller.', 'error');
      return;
    }
    upload.mutate(file);
  };

  const busy = upload.isPending || remove.isPending;

  return (
    <Paper variant="outlined" sx={{ p: 2, height: '100%' }}>
      <Typography variant="subtitle2" gutterBottom>
        {label}
      </Typography>
      <Box
        sx={{
          height: 120,
          display: 'grid',
          placeItems: 'center',
          bgcolor: 'action.hover',
          borderRadius: 1,
          mb: 1.5,
          overflow: 'hidden',
        }}
      >
        {dataUrl ? (
          <img src={dataUrl} alt={`${label} preview`} style={{ maxWidth: '100%', maxHeight: 120, objectFit: 'contain' }} />
        ) : (
          <Typography variant="body2" color="text.secondary">
            {companyId ? 'No image uploaded' : 'Save the company first to upload'}
          </Typography>
        )}
      </Box>
      {editable && (
        <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
          <input
            ref={inputRef}
            type="file"
            accept="image/png,image/jpeg"
            hidden
            aria-label={`Choose ${label} file`}
            onChange={(e) => onFile(e.target.files?.[0])}
          />
          <Button size="small" variant="outlined" startIcon={<UploadIcon />} disabled={!companyId || busy} onClick={() => inputRef.current?.click()}>
            {dataUrl ? 'Replace' : 'Upload'}
          </Button>
          {dataUrl && (
            <Button size="small" color="error" startIcon={<DeleteIcon />} disabled={busy} onClick={() => remove.mutate()}>
              Remove
            </Button>
          )}
        </Box>
      )}
      <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 1 }}>
        PNG or JPEG, up to 512 KB
      </Typography>
    </Paper>
  );
}
