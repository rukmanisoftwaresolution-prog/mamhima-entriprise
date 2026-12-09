import { Alert, Box, Button, Card, CardContent, FormControlLabel, Grid, MenuItem, Switch, TextField } from '@mui/material';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Controller, useForm } from 'react-hook-form';
import { saveCompany } from '../../api/companies';
import { useNotify } from '../../context/NotifyContext';
import type { Company } from '../../types/api';
import { applyFieldErrors, getErrorMessage } from '../../utils/errors';
import { INDIAN_STATES, findStateByName } from '../../utils/states';
import ImageUpload from './ImageUpload';

interface FormValues {
  companyName: string;
  gstin: string;
  pan: string;
  address: string;
  state: string;
  stateCode: string;
  mobile: string;
  email: string;
  website: string;
  bankName: string;
  branchName: string;
  accountNumber: string;
  ifscCode: string;
  upiId: string;
  terms: string;
  active: boolean;
}

const GSTIN = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/;
const PAN = /^[A-Z]{5}[0-9]{4}[A-Z]$/;

const toValues = (c?: Company): FormValues => ({
  companyName: c?.companyName ?? '',
  gstin: c?.gstin ?? '',
  pan: c?.pan ?? '',
  address: c?.address ?? '',
  state: c?.state ?? '',
  stateCode: c?.stateCode ?? '',
  mobile: c?.mobile ?? '',
  email: c?.email ?? '',
  website: c?.website ?? '',
  bankName: c?.bankName ?? '',
  branchName: c?.branchName ?? '',
  accountNumber: c?.accountNumber ?? '',
  ifscCode: c?.ifscCode ?? '',
  upiId: c?.upiId ?? '',
  terms: c?.terms ?? '',
  active: c?.active ?? true,
});

const opt = (v: string): string | undefined => (v.trim() === '' ? undefined : v.trim());

interface Props {
  company?: Company;
  editable: boolean;
  onSaved: (company: Company) => void;
}

/** Remount with a different `key` to load another company. */
export default function CompanyForm({ company, editable, onSaved }: Props) {
  const queryClient = useQueryClient();
  const { notify } = useNotify();
  const { register, control, handleSubmit, setValue, setError, watch, formState } = useForm<FormValues>({ defaultValues: toValues(company) });
  const { errors } = formState;
  const state = watch('state');
  const ro = { disabled: !editable };

  const mutation = useMutation({
    mutationFn: (v: FormValues) =>
      saveCompany({
        id: company?.id,
        companyName: v.companyName.trim(),
        gstin: v.gstin.trim().toUpperCase(),
        pan: opt(v.pan)?.toUpperCase(),
        address: v.address.trim(),
        state: v.state.trim(),
        stateCode: v.stateCode.trim(),
        mobile: opt(v.mobile),
        email: opt(v.email),
        website: opt(v.website),
        bankName: opt(v.bankName),
        branchName: opt(v.branchName),
        accountNumber: opt(v.accountNumber),
        ifscCode: opt(v.ifscCode)?.toUpperCase(),
        upiId: opt(v.upiId),
        terms: opt(v.terms),
        active: v.active,
      }),
    onSuccess: (saved) => {
      void queryClient.invalidateQueries({ queryKey: ['companies'] });
      notify(company?.id ? 'Company updated' : 'Company created');
      onSaved(saved);
    },
    onError: (err) => {
      applyFieldErrors(err, setError);
    },
  });

  const stateOptions = state && !findStateByName(state) ? [state] : [];

  return (
    <Box component="form" noValidate onSubmit={handleSubmit((v) => mutation.mutate(v))}>
      {!editable && (
        <Alert severity="info" sx={{ mb: 2 }}>
          Only administrators can change company settings.
        </Alert>
      )}
      {mutation.isError && (
        <Alert severity="error" sx={{ mb: 2 }}>
          {getErrorMessage(mutation.error)}
        </Alert>
      )}
      <Card sx={{ mb: 2 }}>
        <CardContent>
          <Grid container spacing={2}>
            <Grid item xs={12} md={6}>
              <TextField label="Company name *" {...register('companyName', { required: 'Company name is required' })} {...ro} error={!!errors.companyName} helperText={errors.companyName?.message} />
            </Grid>
            <Grid item xs={12} sm={6} md={3}>
              <TextField
                label="GSTIN *"
                {...register('gstin', { required: 'GSTIN is required', setValueAs: (v: string) => v.toUpperCase(), validate: (v) => GSTIN.test(v) || 'Invalid GSTIN' })}
                {...ro}
                inputProps={{ maxLength: 15 }}
                error={!!errors.gstin}
                helperText={errors.gstin?.message}
              />
            </Grid>
            <Grid item xs={12} sm={6} md={3}>
              <TextField
                label="PAN"
                {...register('pan', { setValueAs: (v: string) => v.toUpperCase(), validate: (v) => !v || PAN.test(v) || 'Invalid PAN' })}
                {...ro}
                inputProps={{ maxLength: 10 }}
                error={!!errors.pan}
                helperText={errors.pan?.message}
              />
            </Grid>
            <Grid item xs={12}>
              <TextField label="Address *" multiline minRows={2} {...register('address', { required: 'Address is required' })} {...ro} error={!!errors.address} helperText={errors.address?.message} />
            </Grid>
            <Grid item xs={12} sm={6} md={4}>
              <Controller
                control={control}
                name="state"
                rules={{ required: 'State is required' }}
                render={({ field, fieldState }) => (
                  <TextField
                    select
                    label="State *"
                    {...field}
                    {...ro}
                    onChange={(e) => {
                      field.onChange(e);
                      const found = findStateByName(e.target.value);
                      if (found) setValue('stateCode', found.code, { shouldValidate: true, shouldDirty: true });
                    }}
                    error={!!fieldState.error}
                    helperText={fieldState.error?.message}
                  >
                    {[...stateOptions, ...INDIAN_STATES.map((s) => s.name)].map((name) => (
                      <MenuItem key={name} value={name}>
                        {name}
                      </MenuItem>
                    ))}
                  </TextField>
                )}
              />
            </Grid>
            <Grid item xs={12} sm={6} md={2}>
              <TextField
                label="State code *"
                {...register('stateCode', { required: 'State code is required', pattern: { value: /^\d{2}$/, message: '2 digits' } })}
                {...ro}
                inputProps={{ maxLength: 2, inputMode: 'numeric' }}
                error={!!errors.stateCode}
                helperText={errors.stateCode?.message}
              />
            </Grid>
            <Grid item xs={12} sm={6} md={3}>
              <TextField label="Mobile" {...register('mobile')} {...ro} error={!!errors.mobile} helperText={errors.mobile?.message} />
            </Grid>
            <Grid item xs={12} sm={6} md={3}>
              <TextField label="Email" type="email" {...register('email')} {...ro} error={!!errors.email} helperText={errors.email?.message} />
            </Grid>
            <Grid item xs={12} md={6}>
              <TextField label="Website" {...register('website')} {...ro} error={!!errors.website} helperText={errors.website?.message} />
            </Grid>
            <Grid item xs={12} md={6} sx={{ display: 'flex', alignItems: 'center' }}>
              <Controller
                control={control}
                name="active"
                render={({ field }) => (
                  <FormControlLabel
                    control={<Switch checked={field.value} onChange={(e) => field.onChange(e.target.checked)} disabled={!editable} />}
                    label="Active (available for new invoices)"
                  />
                )}
              />
            </Grid>
          </Grid>
        </CardContent>
      </Card>

      <Card sx={{ mb: 2 }}>
        <CardContent>
          <Grid container spacing={2}>
            <Grid item xs={12} sm={6} md={4}>
              <TextField label="Bank name" {...register('bankName')} {...ro} error={!!errors.bankName} helperText={errors.bankName?.message} />
            </Grid>
            <Grid item xs={12} sm={6} md={4}>
              <TextField label="Branch name" {...register('branchName')} {...ro} error={!!errors.branchName} helperText={errors.branchName?.message} />
            </Grid>
            <Grid item xs={12} sm={6} md={4}>
              <TextField label="Account number" {...register('accountNumber')} {...ro} error={!!errors.accountNumber} helperText={errors.accountNumber?.message} />
            </Grid>
            <Grid item xs={12} sm={6} md={4}>
              <TextField label="IFSC code" {...register('ifscCode')} {...ro} error={!!errors.ifscCode} helperText={errors.ifscCode?.message} />
            </Grid>
            <Grid item xs={12} sm={6} md={4}>
              <TextField label="UPI ID" {...register('upiId')} {...ro} error={!!errors.upiId} helperText={errors.upiId?.message} />
            </Grid>
            <Grid item xs={12}>
              <TextField label="Terms & conditions" multiline minRows={3} {...register('terms')} {...ro} error={!!errors.terms} helperText={errors.terms?.message} />
            </Grid>
          </Grid>
        </CardContent>
      </Card>

      <Grid container spacing={2} sx={{ mb: 2 }}>
        <Grid item xs={12} sm={6}>
          <ImageUpload companyId={company?.id} kind="logo" label="Company logo" dataUrl={company?.logoDataUrl} editable={editable} />
        </Grid>
        <Grid item xs={12} sm={6}>
          <ImageUpload companyId={company?.id} kind="signature" label="Authorised signature" dataUrl={company?.signatureDataUrl} editable={editable} />
        </Grid>
      </Grid>

      {editable && (
        <Button type="submit" variant="contained" size="large" disabled={mutation.isPending}>
          {mutation.isPending ? 'Saving…' : company?.id ? 'Save changes' : 'Create company'}
        </Button>
      )}
    </Box>
  );
}
