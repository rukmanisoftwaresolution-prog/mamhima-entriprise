import { useEffect } from 'react';
import { Alert, Button, Dialog, DialogActions, DialogContent, DialogTitle, Grid, TextField } from '@mui/material';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { saveProduct } from '../../api/products';
import { useNotify } from '../../context/NotifyContext';
import type { Product } from '../../types/api';
import { applyFieldErrors, getErrorMessage } from '../../utils/errors';

interface FormValues {
  productName: string;
  productCode: string;
  hsnSacCode: string;
  description: string;
  unit: string;
  gstRate: number;
  defaultRate: number;
}

const toValues = (p?: Product): FormValues => ({
  productName: p?.productName ?? '',
  productCode: p?.productCode ?? '',
  hsnSacCode: p?.hsnSacCode ?? '',
  description: p?.description ?? '',
  unit: p?.unit ?? 'Nos',
  gstRate: p?.gstRate ?? 18,
  defaultRate: p?.defaultRate ?? 0,
});

const opt = (v: string): string | undefined => (v.trim() === '' ? undefined : v.trim());

interface Props {
  open: boolean;
  product?: Product;
  onClose: () => void;
}

export default function ProductFormDialog({ open, product, onClose }: Props) {
  const queryClient = useQueryClient();
  const { notify } = useNotify();
  const { register, handleSubmit, reset, setError, formState } = useForm<FormValues>({ defaultValues: toValues(product) });
  const { errors } = formState;

  useEffect(() => {
    if (open) reset(toValues(product));
  }, [open, product, reset]);

  const mutation = useMutation({
    mutationFn: (v: FormValues) =>
      saveProduct({
        id: product?.id,
        productName: v.productName.trim(),
        productCode: v.productCode.trim(),
        hsnSacCode: opt(v.hsnSacCode),
        description: opt(v.description),
        unit: v.unit.trim(),
        gstRate: Number(v.gstRate),
        defaultRate: Number(v.defaultRate),
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['products'] });
      notify(product?.id ? 'Product updated' : 'Product created');
      onClose();
    },
    onError: (err) => {
      applyFieldErrors(err, setError);
    },
  });

  return (
    <Dialog open={open} onClose={mutation.isPending ? undefined : onClose} maxWidth="sm">
      <form onSubmit={handleSubmit((v) => mutation.mutate(v))} noValidate>
        <DialogTitle>{product?.id ? 'Edit product' : 'Add product'}</DialogTitle>
        <DialogContent dividers>
          {mutation.isError && (
            <Alert severity="error" sx={{ mb: 2 }}>
              {getErrorMessage(mutation.error)}
            </Alert>
          )}
          <Grid container spacing={2}>
            <Grid item xs={12} sm={8}>
              <TextField label="Product name *" {...register('productName', { required: 'Product name is required' })} error={!!errors.productName} helperText={errors.productName?.message} />
            </Grid>
            <Grid item xs={12} sm={4}>
              <TextField label="Product code *" {...register('productCode', { required: 'Product code is required' })} error={!!errors.productCode} helperText={errors.productCode?.message} />
            </Grid>
            <Grid item xs={12} sm={6}>
              <TextField label="HSN / SAC code" {...register('hsnSacCode')} error={!!errors.hsnSacCode} helperText={errors.hsnSacCode?.message} />
            </Grid>
            <Grid item xs={12} sm={6}>
              <TextField label="Unit *" {...register('unit', { required: 'Unit is required' })} error={!!errors.unit} helperText={errors.unit?.message} />
            </Grid>
            <Grid item xs={12} sm={6}>
              <TextField
                label="GST rate (%) *"
                type="number"
                {...register('gstRate', {
                  valueAsNumber: true,
                  required: 'GST rate is required',
                  min: { value: 0, message: 'Min 0' },
                  max: { value: 100, message: 'Max 100' },
                })}
                inputProps={{ step: '0.01', min: 0, max: 100 }}
                error={!!errors.gstRate}
                helperText={errors.gstRate?.message}
              />
            </Grid>
            <Grid item xs={12} sm={6}>
              <TextField
                label="Default rate (₹) *"
                type="number"
                {...register('defaultRate', { valueAsNumber: true, required: 'Rate is required', min: { value: 0, message: 'Must be 0 or more' } })}
                inputProps={{ step: '0.01', min: 0 }}
                error={!!errors.defaultRate}
                helperText={errors.defaultRate?.message}
              />
            </Grid>
            <Grid item xs={12}>
              <TextField label="Description" multiline minRows={2} {...register('description')} error={!!errors.description} helperText={errors.description?.message} />
            </Grid>
          </Grid>
        </DialogContent>
        <DialogActions>
          <Button onClick={onClose} disabled={mutation.isPending}>
            Cancel
          </Button>
          <Button type="submit" variant="contained" disabled={mutation.isPending}>
            {mutation.isPending ? 'Saving…' : 'Save'}
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  );
}
