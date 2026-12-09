import { Button, Card, CardContent, Grid, TextField, Typography, Box } from '@mui/material';
import type { FieldErrors, UseFormRegister } from 'react-hook-form';
import type { InvoiceFormValues } from '../../pages/invoices/invoiceForm';

interface Props {
  prefix: 'billTo' | 'shipTo';
  title: string;
  register: UseFormRegister<InvoiceFormValues>;
  errors: FieldErrors<InvoiceFormValues>;
  onCopyFromBilling?: () => void;
}

export default function PartyFields({ prefix, title, register, errors, onCopyFromBilling }: Props) {
  const e = errors[prefix];
  return (
    <Card sx={{ height: '100%' }}>
      <CardContent>
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1.5, gap: 1, flexWrap: 'wrap' }}>
          <Typography variant="h6" component="h2">
            {title}
          </Typography>
          {onCopyFromBilling && (
            <Button size="small" onClick={onCopyFromBilling}>
              Same as billing
            </Button>
          )}
        </Box>
        <Grid container spacing={2}>
          <Grid item xs={12} sm={8}>
            <TextField label="Name *" {...register(`${prefix}.name`, { required: 'Name is required' })} error={!!e?.name} helperText={e?.name?.message} />
          </Grid>
          <Grid item xs={12} sm={4}>
            <TextField label="GSTIN" {...register(`${prefix}.gstin`)} error={!!e?.gstin} helperText={e?.gstin?.message} />
          </Grid>
          <Grid item xs={12}>
            <TextField label="Address" multiline minRows={2} {...register(`${prefix}.address`)} error={!!e?.address} helperText={e?.address?.message} />
          </Grid>
          <Grid item xs={12} sm={5}>
            <TextField label="State" {...register(`${prefix}.state`)} error={!!e?.state} helperText={e?.state?.message} />
          </Grid>
          <Grid item xs={12} sm={7}>
            <TextField label="Contact (person / mobile / email)" {...register(`${prefix}.contact`)} error={!!e?.contact} helperText={e?.contact?.message} />
          </Grid>
        </Grid>
      </CardContent>
    </Card>
  );
}
