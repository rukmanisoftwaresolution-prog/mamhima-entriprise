import { useEffect } from 'react';
import {
  Alert,
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  Grid,
  TextField,
  Typography,
  useMediaQuery,
  useTheme,
} from '@mui/material';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useForm, type UseFormRegister } from 'react-hook-form';
import { saveCustomer } from '../../api/customers';
import { useNotify } from '../../context/NotifyContext';
import type { Address, Customer } from '../../types/api';
import { applyFieldErrors, getErrorMessage } from '../../utils/errors';

interface AddressForm {
  line: string;
  city: string;
  district: string;
  state: string;
  pinCode: string;
}

export interface CustomerFormValues {
  customerName: string;
  companyName: string;
  customerCode: string;
  gstNumber: string;
  panNumber: string;
  contactPerson: string;
  mobileNumber: string;
  alternateMobileNumber: string;
  email: string;
  creditLimit: number;
  creditDays: number;
  openingBalance: number;
  billingAddress: AddressForm;
  shippingAddress: AddressForm;
}

const GSTIN = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/;
const PAN = /^[A-Z]{5}[0-9]{4}[A-Z]$/;

const emptyAddress: AddressForm = { line: '', city: '', district: '', state: '', pinCode: '' };

const addressToForm = (a?: Address): AddressForm => ({
  line: a?.line ?? '',
  city: a?.city ?? '',
  district: a?.district ?? '',
  state: a?.state ?? '',
  pinCode: a?.pinCode ?? '',
});

function toFormValues(c?: Customer): CustomerFormValues {
  return {
    customerName: c?.customerName ?? '',
    companyName: c?.companyName ?? '',
    customerCode: c?.customerCode ?? '',
    gstNumber: c?.gstNumber ?? '',
    panNumber: c?.panNumber ?? '',
    contactPerson: c?.contactPerson ?? '',
    mobileNumber: c?.mobileNumber ?? '',
    alternateMobileNumber: c?.alternateMobileNumber ?? '',
    email: c?.email ?? '',
    creditLimit: c?.creditLimit ?? 0,
    creditDays: c?.creditDays ?? 0,
    openingBalance: c?.openingBalance ?? 0,
    billingAddress: addressToForm(c?.billingAddress),
    shippingAddress: addressToForm(c?.shippingAddress),
  };
}

const opt = (v: string): string | undefined => (v.trim() === '' ? undefined : v.trim());

const toAddress = (a: AddressForm): Address => ({
  line: opt(a.line),
  city: opt(a.city),
  district: opt(a.district),
  state: opt(a.state),
  pinCode: opt(a.pinCode),
});

function toCustomer(v: CustomerFormValues, id?: number): Customer {
  return {
    id,
    customerName: v.customerName.trim(),
    companyName: opt(v.companyName),
    customerCode: v.customerCode.trim(),
    gstNumber: opt(v.gstNumber)?.toUpperCase(),
    panNumber: opt(v.panNumber)?.toUpperCase(),
    contactPerson: opt(v.contactPerson),
    mobileNumber: opt(v.mobileNumber),
    alternateMobileNumber: opt(v.alternateMobileNumber),
    email: opt(v.email),
    billingAddress: toAddress(v.billingAddress),
    shippingAddress: toAddress(v.shippingAddress),
    creditLimit: Number(v.creditLimit) || 0,
    creditDays: Number(v.creditDays) || 0,
    openingBalance: Number(v.openingBalance) || 0,
  };
}

function AddressFields({
  prefix,
  register,
  errors,
}: {
  prefix: 'billingAddress' | 'shippingAddress';
  register: UseFormRegister<CustomerFormValues>;
  errors: Partial<Record<keyof AddressForm, { message?: string }>> | undefined;
}) {
  return (
    <Grid container spacing={2}>
      <Grid item xs={12}>
        <TextField label="Address line" {...register(`${prefix}.line`)} error={!!errors?.line} helperText={errors?.line?.message} />
      </Grid>
      <Grid item xs={12} sm={6} md={3}>
        <TextField label="City" {...register(`${prefix}.city`)} error={!!errors?.city} helperText={errors?.city?.message} />
      </Grid>
      <Grid item xs={12} sm={6} md={3}>
        <TextField label="District" {...register(`${prefix}.district`)} error={!!errors?.district} helperText={errors?.district?.message} />
      </Grid>
      <Grid item xs={12} sm={6} md={3}>
        <TextField label="State" {...register(`${prefix}.state`)} error={!!errors?.state} helperText={errors?.state?.message} />
      </Grid>
      <Grid item xs={12} sm={6} md={3}>
        <TextField
          label="PIN code"
          {...register(`${prefix}.pinCode`, { pattern: { value: /^\d{6}$/, message: 'PIN must be 6 digits' } })}
          inputProps={{ inputMode: 'numeric', maxLength: 6 }}
          error={!!errors?.pinCode}
          helperText={errors?.pinCode?.message}
        />
      </Grid>
    </Grid>
  );
}

interface Props {
  open: boolean;
  customer?: Customer;
  onClose: () => void;
  onSaved?: (customer: Customer) => void;
}

export default function CustomerFormDialog({ open, customer, onClose, onSaved }: Props) {
  const theme = useTheme();
  const fullScreen = useMediaQuery(theme.breakpoints.down('sm'));
  const queryClient = useQueryClient();
  const { notify } = useNotify();
  const { register, handleSubmit, reset, setError, setValue, getValues, formState } = useForm<CustomerFormValues>({
    defaultValues: toFormValues(customer),
  });
  const { errors } = formState;

  useEffect(() => {
    if (open) reset(toFormValues(customer));
  }, [open, customer, reset]);

  const mutation = useMutation({
    mutationFn: (v: CustomerFormValues) => saveCustomer(toCustomer(v, customer?.id)),
    onSuccess: (saved) => {
      void queryClient.invalidateQueries({ queryKey: ['customers'] });
      void queryClient.invalidateQueries({ queryKey: ['customer-profile'] });
      notify(customer?.id ? 'Customer updated' : 'Customer created');
      onSaved?.(saved);
      onClose();
    },
    onError: (err) => {
      applyFieldErrors(err, setError);
    },
  });

  const copyBilling = () => setValue('shippingAddress', { ...getValues('billingAddress') ?? emptyAddress }, { shouldDirty: true });

  return (
    <Dialog open={open} onClose={mutation.isPending ? undefined : onClose} maxWidth="md" fullScreen={fullScreen} scroll="paper">
      <form onSubmit={handleSubmit((v) => mutation.mutate(v))} noValidate>
        <DialogTitle>{customer?.id ? 'Edit customer' : 'Add customer'}</DialogTitle>
        <DialogContent dividers>
          {mutation.isError && (
            <Alert severity="error" sx={{ mb: 2 }}>
              {getErrorMessage(mutation.error)}
            </Alert>
          )}
          <Grid container spacing={2}>
            <Grid item xs={12} sm={6}>
              <TextField label="Customer name *" {...register('customerName', { required: 'Customer name is required' })} error={!!errors.customerName} helperText={errors.customerName?.message} />
            </Grid>
            <Grid item xs={12} sm={6}>
              <TextField label="Company name" {...register('companyName')} error={!!errors.companyName} helperText={errors.companyName?.message} />
            </Grid>
            <Grid item xs={12} sm={4}>
              <TextField label="Customer code *" {...register('customerCode', { required: 'Customer code is required' })} error={!!errors.customerCode} helperText={errors.customerCode?.message} />
            </Grid>
            <Grid item xs={12} sm={4}>
              <TextField
                label="GST number"
                {...register('gstNumber', { setValueAs: (v: string) => v.toUpperCase(), validate: (v) => !v || GSTIN.test(v) || 'Invalid GSTIN' })}
                error={!!errors.gstNumber}
                helperText={errors.gstNumber?.message}
                inputProps={{ maxLength: 15 }}
              />
            </Grid>
            <Grid item xs={12} sm={4}>
              <TextField
                label="PAN number"
                {...register('panNumber', { setValueAs: (v: string) => v.toUpperCase(), validate: (v) => !v || PAN.test(v) || 'Invalid PAN' })}
                error={!!errors.panNumber}
                helperText={errors.panNumber?.message}
                inputProps={{ maxLength: 10 }}
              />
            </Grid>
            <Grid item xs={12} sm={6}>
              <TextField label="Contact person" {...register('contactPerson')} error={!!errors.contactPerson} helperText={errors.contactPerson?.message} />
            </Grid>
            <Grid item xs={12} sm={6}>
              <TextField
                label="Email"
                type="email"
                {...register('email', { pattern: { value: /^[^\s@]+@[^\s@]+\.[^\s@]+$/, message: 'Invalid email' } })}
                error={!!errors.email}
                helperText={errors.email?.message}
              />
            </Grid>
            <Grid item xs={12} sm={6}>
              <TextField
                label="Mobile number"
                {...register('mobileNumber', { pattern: { value: /^\d{10}$/, message: 'Mobile must be 10 digits' } })}
                inputProps={{ inputMode: 'numeric', maxLength: 10 }}
                error={!!errors.mobileNumber}
                helperText={errors.mobileNumber?.message}
              />
            </Grid>
            <Grid item xs={12} sm={6}>
              <TextField
                label="Alternate mobile"
                {...register('alternateMobileNumber', { pattern: { value: /^\d{10}$/, message: 'Mobile must be 10 digits' } })}
                inputProps={{ inputMode: 'numeric', maxLength: 10 }}
                error={!!errors.alternateMobileNumber}
                helperText={errors.alternateMobileNumber?.message}
              />
            </Grid>
            <Grid item xs={12} sm={4}>
              <TextField
                label="Credit limit (₹) *"
                type="number"
                {...register('creditLimit', { valueAsNumber: true, required: 'Required', min: { value: 0, message: 'Must be 0 or more' } })}
                inputProps={{ step: '0.01', min: 0 }}
                error={!!errors.creditLimit}
                helperText={errors.creditLimit?.message}
              />
            </Grid>
            <Grid item xs={12} sm={4}>
              <TextField
                label="Credit days *"
                type="number"
                {...register('creditDays', { valueAsNumber: true, required: 'Required', min: { value: 0, message: 'Must be 0 or more' } })}
                inputProps={{ step: 1, min: 0 }}
                error={!!errors.creditDays}
                helperText={errors.creditDays?.message}
              />
            </Grid>
            <Grid item xs={12} sm={4}>
              <TextField
                label="Opening balance (₹) *"
                type="number"
                {...register('openingBalance', { valueAsNumber: true, required: 'Required' })}
                inputProps={{ step: '0.01' }}
                error={!!errors.openingBalance}
                helperText={errors.openingBalance?.message}
              />
            </Grid>
          </Grid>

          <Divider sx={{ my: 3 }} />
          <Typography variant="subtitle1" fontWeight={700} gutterBottom>
            Billing address
          </Typography>
          <AddressFields prefix="billingAddress" register={register} errors={errors.billingAddress} />

          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mt: 3, mb: 1, flexWrap: 'wrap', gap: 1 }}>
            <Typography variant="subtitle1" fontWeight={700}>
              Shipping address
            </Typography>
            <Button size="small" onClick={copyBilling}>
              Same as billing
            </Button>
          </Box>
          <AddressFields prefix="shippingAddress" register={register} errors={errors.shippingAddress} />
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
