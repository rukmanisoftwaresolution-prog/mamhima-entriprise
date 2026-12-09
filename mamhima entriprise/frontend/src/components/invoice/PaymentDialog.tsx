import { useEffect } from 'react';
import { Alert, Button, Dialog, DialogActions, DialogContent, DialogTitle, Grid, MenuItem, TextField, Typography } from '@mui/material';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Controller, useForm } from 'react-hook-form';
import { recordPayment } from '../../api/invoices';
import { useNotify } from '../../context/NotifyContext';
import type { PaymentMode } from '../../types/api';
import { todayIso } from '../../utils/dates';
import { applyFieldErrors, getErrorMessage } from '../../utils/errors';
import { formatMoney } from '../../utils/format';

const MODES: PaymentMode[] = ['CASH', 'UPI', 'IMPS', 'NEFT', 'RTGS', 'CHEQUE'];
const UTR_MODES: PaymentMode[] = ['UPI', 'IMPS', 'NEFT', 'RTGS'];

interface FormValues {
  paymentDate: string;
  amount: number;
  mode: PaymentMode;
  utrNumber: string;
  chequeNumber: string;
  remarks: string;
}

interface Props {
  open: boolean;
  invoiceId: number;
  balance: number;
  onClose: () => void;
}

const defaults = (balance: number): FormValues => ({
  paymentDate: todayIso(),
  amount: balance,
  mode: 'CASH',
  utrNumber: '',
  chequeNumber: '',
  remarks: '',
});

const opt = (v: string): string | undefined => (v.trim() === '' ? undefined : v.trim());

export default function PaymentDialog({ open, invoiceId, balance, onClose }: Props) {
  const queryClient = useQueryClient();
  const { notify } = useNotify();
  const { register, control, handleSubmit, reset, setError, watch, formState } = useForm<FormValues>({ defaultValues: defaults(balance) });
  const { errors } = formState;
  const mode = watch('mode');

  useEffect(() => {
    if (open) reset(defaults(balance));
  }, [open, balance, reset]);

  const mutation = useMutation({
    mutationFn: (v: FormValues) =>
      recordPayment(invoiceId, {
        paymentDate: v.paymentDate,
        amount: v.amount,
        mode: v.mode,
        utrNumber: UTR_MODES.includes(v.mode) ? opt(v.utrNumber) : undefined,
        chequeNumber: v.mode === 'CHEQUE' ? opt(v.chequeNumber) : undefined,
        remarks: opt(v.remarks),
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['invoices'] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      void queryClient.invalidateQueries({ queryKey: ['customer-profile'] });
      void queryClient.invalidateQueries({ queryKey: ['reports'] });
      notify('Payment recorded');
      onClose();
    },
    onError: (err) => {
      applyFieldErrors(err, setError);
    },
  });

  return (
    <Dialog open={open} onClose={mutation.isPending ? undefined : onClose} maxWidth="sm">
      <form onSubmit={handleSubmit((v) => mutation.mutate(v))} noValidate>
        <DialogTitle>Record payment</DialogTitle>
        <DialogContent dividers>
          <Typography variant="body2" sx={{ mb: 2 }}>
            Balance amount: <strong>{formatMoney(balance)}</strong>
          </Typography>
          {mutation.isError && (
            <Alert severity="error" sx={{ mb: 2 }}>
              {getErrorMessage(mutation.error)}
            </Alert>
          )}
          <Grid container spacing={2}>
            <Grid item xs={12} sm={6}>
              <TextField
                label="Payment date *"
                type="date"
                InputLabelProps={{ shrink: true }}
                {...register('paymentDate', { required: 'Payment date is required' })}
                error={!!errors.paymentDate}
                helperText={errors.paymentDate?.message}
              />
            </Grid>
            <Grid item xs={12} sm={6}>
              <TextField
                label="Amount (₹) *"
                type="number"
                inputProps={{ step: '0.01', min: 0, max: balance }}
                {...register('amount', {
                  valueAsNumber: true,
                  validate: (v) => (v > 0 ? v <= balance + 0.001 || 'Amount cannot exceed the balance' : 'Amount must be greater than 0'),
                })}
                error={!!errors.amount}
                helperText={errors.amount?.message}
              />
            </Grid>
            <Grid item xs={12} sm={6}>
              <Controller
                control={control}
                name="mode"
                render={({ field }) => (
                  <TextField select label="Payment mode *" {...field}>
                    {MODES.map((m) => (
                      <MenuItem key={m} value={m}>
                        {m}
                      </MenuItem>
                    ))}
                  </TextField>
                )}
              />
            </Grid>
            {UTR_MODES.includes(mode) && (
              <Grid item xs={12} sm={6}>
                <TextField
                  label="UTR number *"
                  {...register('utrNumber', { validate: (v) => !UTR_MODES.includes(mode) || v.trim() !== '' || 'UTR number is required' })}
                  error={!!errors.utrNumber}
                  helperText={errors.utrNumber?.message}
                />
              </Grid>
            )}
            {mode === 'CHEQUE' && (
              <Grid item xs={12} sm={6}>
                <TextField
                  label="Cheque number *"
                  {...register('chequeNumber', { validate: (v) => mode !== 'CHEQUE' || v.trim() !== '' || 'Cheque number is required' })}
                  error={!!errors.chequeNumber}
                  helperText={errors.chequeNumber?.message}
                />
              </Grid>
            )}
            <Grid item xs={12}>
              <TextField label="Remarks" multiline minRows={2} {...register('remarks')} error={!!errors.remarks} helperText={errors.remarks?.message} />
            </Grid>
          </Grid>
        </DialogContent>
        <DialogActions>
          <Button onClick={onClose} disabled={mutation.isPending}>
            Cancel
          </Button>
          <Button type="submit" variant="contained" disabled={mutation.isPending}>
            {mutation.isPending ? 'Saving…' : 'Record payment'}
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  );
}
