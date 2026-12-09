import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  CircularProgress,
  FormControlLabel,
  Grid,
  MenuItem,
  Skeleton,
  Switch,
  TextField,
  Typography,
} from '@mui/material';
import SaveIcon from '@mui/icons-material/Save';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Controller, useFieldArray, useForm, useWatch } from 'react-hook-form';
import { Link as RouterLink, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { getCustomer } from '../../api/customers';
import { listCompanies } from '../../api/companies';
import { createInvoice, getInvoice, updateInvoice } from '../../api/invoices';
import PageHeader from '../../components/common/PageHeader';
import QueryError from '../../components/common/QueryError';
import CustomerAutocomplete from '../../components/invoice/CustomerAutocomplete';
import InvoiceItemsGrid from '../../components/invoice/InvoiceItemsGrid';
import InvoiceTotalsPanel from '../../components/invoice/InvoiceTotalsPanel';
import PartyFields from '../../components/invoice/PartyFields';
import { useNotify } from '../../context/NotifyContext';
import type { Customer } from '../../types/api';
import { amountInWords } from '../../utils/amountInWords';
import { todayIso } from '../../utils/dates';
import { applyFieldErrors } from '../../utils/errors';
import { calcInvoice, isInterState } from '../../utils/invoiceCalc';
import { PLACE_OF_SUPPLY_OPTIONS } from '../../utils/states';
import {
  defaultPlaceOfSupply,
  dueDateFor,
  emptyItem,
  emptyParty,
  formValuesToRequest,
  invoiceToFormValues,
  partyFromCustomer,
  type InvoiceFormValues,
} from './invoiceForm';

const newDefaults = (): InvoiceFormValues => ({
  companyId: '',
  customerId: '',
  invoiceDate: todayIso(),
  dueDate: '',
  placeOfSupply: '',
  reverseCharge: false,
  vehicleNumber: '',
  poNumber: '',
  challanNumber: '',
  notes: '',
  billTo: emptyParty(),
  shipTo: emptyParty(),
  items: [emptyItem()],
});

const hasAddress = (c: Customer['shippingAddress']): boolean =>
  Object.values(c ?? {}).some((v) => typeof v === 'string' && v.trim() !== '');

export default function InvoiceFormPage() {
  const { id } = useParams();
  const editId = id ? Number(id) : undefined;
  const [searchParams] = useSearchParams();
  const presetCustomerId = Number(searchParams.get('customerId')) || undefined;
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { notify, notifyError } = useNotify();

  const [customer, setCustomer] = useState<Customer | null>(null);
  const dueDirty = useRef(false);
  const posTouched = useRef(false);
  const loadedInvoiceId = useRef<number | null>(null);
  const presetApplied = useRef(false);

  const { control, register, handleSubmit, setValue, getValues, reset, setError, formState } = useForm<InvoiceFormValues>({
    defaultValues: newDefaults(),
  });
  const { errors } = formState;
  const { fields, append, remove } = useFieldArray({ control, name: 'items' });

  const items = useWatch({ control, name: 'items' });
  const placeOfSupply = useWatch({ control, name: 'placeOfSupply' });
  const companyId = useWatch({ control, name: 'companyId' });
  const invoiceDate = useWatch({ control, name: 'invoiceDate' });

  const companiesQuery = useQuery({ queryKey: ['companies'], queryFn: listCompanies, staleTime: 60_000 });
  const invoiceQuery = useQuery({
    queryKey: ['invoices', 'detail', editId],
    queryFn: () => getInvoice(editId as number),
    enabled: editId !== undefined,
  });
  const invoice = invoiceQuery.data;
  const customerIdToLoad = invoice?.customerId ?? (editId === undefined ? presetCustomerId : undefined);
  const customerQuery = useQuery({
    queryKey: ['customers', 'detail', customerIdToLoad],
    queryFn: () => getCustomer(customerIdToLoad as number),
    enabled: customerIdToLoad !== undefined,
  });

  const companies = companiesQuery.data;
  const company = companies?.find((c) => c.id === companyId);
  const blocked = !!invoice && (invoice.status === 'CANCELLED' || invoice.payments.length > 0 || invoice.amountPaid > 0);

  const selectableCompanies = useMemo(
    () => (companies ?? []).filter((c) => c.active || c.id === companyId),
    [companies, companyId],
  );

  // Edit mode: load the invoice into the form once.
  useEffect(() => {
    if (invoice && loadedInvoiceId.current !== invoice.id) {
      loadedInvoiceId.current = invoice.id;
      dueDirty.current = true;
      posTouched.current = true;
      reset(invoiceToFormValues(invoice));
    }
  }, [invoice, reset]);

  // Edit mode / preset: show the customer in the autocomplete without touching the editable parties.
  useEffect(() => {
    if (customerQuery.data && editId !== undefined) setCustomer(customerQuery.data);
  }, [customerQuery.data, editId]);

  // New mode: default company (first active) and its state as place of supply.
  useEffect(() => {
    if (editId !== undefined || !companies || companies.length === 0) return;
    if (getValues('companyId') === '') {
      const first = companies.find((c) => c.active) ?? companies[0];
      setValue('companyId', first.id ?? '');
    }
    if (!posTouched.current && getValues('placeOfSupply') === '') {
      const current = companies.find((c) => c.id === getValues('companyId'));
      setValue('placeOfSupply', defaultPlaceOfSupply(customer, current));
    }
  }, [companies, editId, customer, getValues, setValue]);

  const applyCustomer = (c: Customer | null, comp = company) => {
    setCustomer(c);
    setValue('customerId', c?.id ?? '', { shouldValidate: formState.isSubmitted, shouldDirty: true });
    if (!c) return;
    setValue('billTo', partyFromCustomer(c, c.billingAddress), { shouldDirty: true });
    setValue('shipTo', partyFromCustomer(c, hasAddress(c.shippingAddress) ? c.shippingAddress : c.billingAddress), { shouldDirty: true });
    dueDirty.current = false;
    setValue('dueDate', dueDateFor(getValues('invoiceDate'), c), { shouldDirty: true });
    posTouched.current = false;
    setValue('placeOfSupply', defaultPlaceOfSupply(c, comp), { shouldDirty: true, shouldValidate: formState.isSubmitted });
  };

  // New mode: pre-select customer when arriving from a customer profile.
  useEffect(() => {
    if (editId === undefined && customerQuery.data && !presetApplied.current && companies) {
      presetApplied.current = true;
      applyCustomer(customerQuery.data);
    }
  }, [customerQuery.data, companies, editId]);

  const interState = isInterState(placeOfSupply, company?.stateCode);
  const calc = useMemo(
    () =>
      calcInvoice(
        (items ?? []).map((i) => ({
          quantity: Number(i.quantity) || 0,
          rate: Number(i.rate) || 0,
          discountPercent: Number(i.discountPercent) || 0,
          gstRate: Number(i.gstRate) || 0,
        })),
        interState,
      ),
    [items, interState],
  );

  const placeOptions = useMemo(
    () => (placeOfSupply && !PLACE_OF_SUPPLY_OPTIONS.includes(placeOfSupply) ? [placeOfSupply, ...PLACE_OF_SUPPLY_OPTIONS] : PLACE_OF_SUPPLY_OPTIONS),
    [placeOfSupply],
  );

  const mutation = useMutation({
    mutationFn: (values: InvoiceFormValues) => {
      const request = formValuesToRequest(values);
      return editId !== undefined ? updateInvoice(editId, request) : createInvoice(request);
    },
    onSuccess: (saved) => {
      void queryClient.invalidateQueries({ queryKey: ['invoices'] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      void queryClient.invalidateQueries({ queryKey: ['customer-profile'] });
      void queryClient.invalidateQueries({ queryKey: ['reports'] });
      notify(editId !== undefined ? `Invoice ${saved.invoiceNumber} updated` : `Invoice ${saved.invoiceNumber} created`);
      navigate(`/invoices/${saved.id}`);
    },
    onError: (err) => {
      applyFieldErrors(err, setError);
      notifyError(err);
    },
  });

  const title = editId !== undefined ? `Edit invoice${invoice ? ` ${invoice.invoiceNumber}` : ''}` : 'New invoice';

  if (editId !== undefined && invoiceQuery.isLoading) {
    return (
      <>
        <PageHeader title={title} />
        <Skeleton variant="rounded" height={400} />
      </>
    );
  }
  if (invoiceQuery.error) return <QueryError error={invoiceQuery.error} onRetry={() => void invoiceQuery.refetch()} />;

  if (blocked && invoice) {
    return (
      <>
        <PageHeader title={title} />
        <Alert
          severity="warning"
          action={
            <Button color="inherit" size="small" component={RouterLink} to={`/invoices/${invoice.id}`}>
              Back to invoice
            </Button>
          }
        >
          {invoice.status === 'CANCELLED'
            ? 'This invoice is cancelled and can no longer be edited.'
            : 'This invoice has payments recorded and cannot be edited. Delete the payments first to edit it.'}
        </Alert>
      </>
    );
  }

  const onInvalid = () => notify('Please correct the highlighted fields before saving.', 'error');

  return (
    <Box component="form" noValidate onSubmit={handleSubmit((v) => mutation.mutate(v), onInvalid)}>
      <PageHeader
        title={title}
        subtitle={invoice ? undefined : 'The invoice number is assigned automatically when you save'}
        actions={
          <>
            <Button component={RouterLink} to={editId !== undefined ? `/invoices/${editId}` : '/invoices'} disabled={mutation.isPending}>
              Cancel
            </Button>
            <Button
              type="submit"
              variant="contained"
              startIcon={mutation.isPending ? <CircularProgress size={16} color="inherit" /> : <SaveIcon />}
              disabled={mutation.isPending}
            >
              Save invoice
            </Button>
          </>
        }
      />
      {companiesQuery.error && <QueryError error={companiesQuery.error} onRetry={() => void companiesQuery.refetch()} />}
      {companies && companies.length === 0 && (
        <Alert severity="warning" sx={{ mb: 2 }}>
          No company is configured yet. An administrator must add a company in Company Settings before invoices can be created.
        </Alert>
      )}

      <Card sx={{ mb: 2 }}>
        <CardContent>
          <Typography variant="h6" component="h2" gutterBottom>
            Invoice details
          </Typography>
          <Grid container spacing={2}>
            <Grid item xs={12} md={4}>
              <Controller
                control={control}
                name="companyId"
                rules={{ validate: (v) => v !== '' || 'Company is required' }}
                render={({ field, fieldState }) => (
                  <TextField
                    select
                    label="Company *"
                    {...field}
                    onChange={(e) => {
                      const next = Number(e.target.value);
                      field.onChange(next);
                      if (!posTouched.current) {
                        const comp = companies?.find((c) => c.id === next);
                        setValue('placeOfSupply', defaultPlaceOfSupply(customer, comp));
                      }
                    }}
                    error={!!fieldState.error}
                    helperText={fieldState.error?.message}
                  >
                    {selectableCompanies.map((c) => (
                      <MenuItem key={c.id} value={c.id}>
                        {c.companyName} ({c.gstin})
                      </MenuItem>
                    ))}
                  </TextField>
                )}
              />
            </Grid>
            <Grid item xs={12} md={5}>
              <Controller
                control={control}
                name="customerId"
                rules={{ validate: (v) => v !== '' || 'Select a customer' }}
                render={({ fieldState }) => (
                  <CustomerAutocomplete
                    value={customer}
                    onChange={(c) => applyCustomer(c)}
                    error={!!fieldState.error}
                    helperText={fieldState.error?.message ?? errors.customerId?.message}
                  />
                )}
              />
            </Grid>
            <Grid item xs={6} md={3}>
              <TextField
                label="Invoice date *"
                type="date"
                InputLabelProps={{ shrink: true }}
                {...register('invoiceDate', {
                  required: 'Invoice date is required',
                  onChange: (e: { target: { value: string } }) => {
                    if (!dueDirty.current && customer) setValue('dueDate', dueDateFor(e.target.value, customer));
                  },
                })}
                error={!!errors.invoiceDate}
                helperText={errors.invoiceDate?.message}
              />
            </Grid>
            <Grid item xs={6} md={3}>
              <TextField
                label="Due date"
                type="date"
                InputLabelProps={{ shrink: true }}
                inputProps={{ min: invoiceDate || undefined }}
                {...register('dueDate', { onChange: () => (dueDirty.current = true) })}
                error={!!errors.dueDate}
                helperText={errors.dueDate?.message}
              />
            </Grid>
            <Grid item xs={12} md={5}>
              <Controller
                control={control}
                name="placeOfSupply"
                rules={{ required: 'Place of supply is required' }}
                render={({ field, fieldState }) => (
                  <TextField
                    select
                    label="Place of supply *"
                    {...field}
                    onChange={(e) => {
                      posTouched.current = true;
                      field.onChange(e);
                    }}
                    error={!!fieldState.error}
                    helperText={fieldState.error?.message}
                  >
                    {placeOptions.map((p) => (
                      <MenuItem key={p} value={p}>
                        {p}
                      </MenuItem>
                    ))}
                  </TextField>
                )}
              />
            </Grid>
            <Grid item xs={12} md={4} sx={{ display: 'flex', alignItems: 'center', gap: 2, flexWrap: 'wrap' }}>
              <Chip
                color={interState ? 'warning' : 'success'}
                label={interState ? 'Inter-state (IGST)' : 'Intra-state (CGST+SGST)'}
                aria-live="polite"
              />
              <Controller
                control={control}
                name="reverseCharge"
                render={({ field }) => (
                  <FormControlLabel
                    control={<Switch checked={field.value} onChange={(e) => field.onChange(e.target.checked)} />}
                    label={`Reverse charge: ${field.value ? 'Y' : 'N'}`}
                  />
                )}
              />
            </Grid>
            <Grid item xs={12} sm={4}>
              <TextField label="Vehicle number" {...register('vehicleNumber')} error={!!errors.vehicleNumber} helperText={errors.vehicleNumber?.message} />
            </Grid>
            <Grid item xs={12} sm={4}>
              <TextField label="PO number" {...register('poNumber')} error={!!errors.poNumber} helperText={errors.poNumber?.message} />
            </Grid>
            <Grid item xs={12} sm={4}>
              <TextField label="Challan number" {...register('challanNumber')} error={!!errors.challanNumber} helperText={errors.challanNumber?.message} />
            </Grid>
          </Grid>
        </CardContent>
      </Card>

      <Grid container spacing={2} sx={{ mb: 2 }}>
        <Grid item xs={12} md={6}>
          <PartyFields prefix="billTo" title="Bill To" register={register} errors={errors} />
        </Grid>
        <Grid item xs={12} md={6}>
          <PartyFields
            prefix="shipTo"
            title="Ship To"
            register={register}
            errors={errors}
            onCopyFromBilling={() => setValue('shipTo', { ...getValues('billTo') }, { shouldDirty: true })}
          />
        </Grid>
      </Grid>

      <Card sx={{ mb: 2 }}>
        <CardContent>
          <Typography variant="h6" component="h2" gutterBottom>
            Items
          </Typography>
          {errors.items?.root?.message && <Alert severity="error" sx={{ mb: 1 }}>{errors.items.root.message}</Alert>}
          <InvoiceItemsGrid
            control={control}
            setValue={setValue}
            rowIds={fields.map((f) => f.id)}
            results={calc.items}
            interState={interState}
            onAdd={() => append(emptyItem())}
            onRemove={(index) => remove(index)}
          />
          <InvoiceTotalsPanel totals={calc} amountInWords={amountInWords(calc.grandTotal)} />
        </CardContent>
      </Card>

      <Card sx={{ mb: 2 }}>
        <CardContent>
          <TextField label="Notes" multiline minRows={2} {...register('notes')} error={!!errors.notes} helperText={errors.notes?.message} />
        </CardContent>
      </Card>

      <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: 1, pb: 2 }}>
        <Button component={RouterLink} to={editId !== undefined ? `/invoices/${editId}` : '/invoices'} disabled={mutation.isPending}>
          Cancel
        </Button>
        <Button type="submit" variant="contained" size="large" startIcon={<SaveIcon />} disabled={mutation.isPending}>
          Save invoice
        </Button>
      </Box>
    </Box>
  );
}
