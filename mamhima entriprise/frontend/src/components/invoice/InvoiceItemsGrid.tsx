import { Box, Button, IconButton, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, TextField, Tooltip } from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import DeleteIcon from '@mui/icons-material/DeleteOutline';
import { Controller, type Control, type UseFormSetValue } from 'react-hook-form';
import type { Product } from '../../types/api';
import { formatAmount } from '../../utils/format';
import type { CalcItemResult } from '../../utils/invoiceCalc';
import NumberInput from '../common/NumberInput';
import { ITEM_HEADERS } from './InvoiceItemsReadonly';
import ProductAutocomplete from './ProductAutocomplete';
import type { InvoiceFormValues } from '../../pages/invoices/invoiceForm';

interface Props {
  control: Control<InvoiceFormValues>;
  setValue: UseFormSetValue<InvoiceFormValues>;
  rowIds: string[];
  results: CalcItemResult[];
  interState: boolean;
  onAdd: () => void;
  onRemove: (index: number) => void;
}

const cell = { border: 1, borderColor: 'divider', p: 0.5, verticalAlign: 'top' } as const;
const inputSx = { '& .MuiInputBase-input': { py: 0.75, px: 1, fontSize: 13 } } as const;
const rightInput = { style: { textAlign: 'right' as const } };
const WIDTHS = [44, 280, 100, 90, 84, 110, 90, 120, 80, 110, 80, 110, 80, 110, 125, 52];

function Amount({ value, bold }: { value: number; bold?: boolean }) {
  return (
    <TableCell sx={{ ...cell, textAlign: 'right', pt: 1.25, bgcolor: 'action.hover', fontWeight: bold ? 700 : 400, fontSize: 13 }}>
      {formatAmount(value)}
    </TableCell>
  );
}

export default function InvoiceItemsGrid({ control, setValue, rowIds, results, interState, onAdd, onRemove }: Props) {
  return (
    <>
      <TableContainer sx={{ border: 1, borderColor: 'divider', borderRadius: 1, maxWidth: '100%' }}>
        <Table size="small" sx={{ minWidth: 1700, tableLayout: 'fixed' }} aria-label="Invoice items">
          <colgroup>
            {WIDTHS.map((w, i) => (
              <col key={i} style={{ width: w }} />
            ))}
          </colgroup>
          <TableHead>
            <TableRow>
              {ITEM_HEADERS.map((h) => (
                <TableCell key={h} sx={{ border: 1, borderColor: 'divider', px: 1, py: 1, fontSize: 12.5 }} align="center">
                  {h}
                </TableCell>
              ))}
              <TableCell sx={{ border: 1, borderColor: 'divider', px: 0.5 }} />
            </TableRow>
          </TableHead>
          <TableBody>
            {rowIds.map((id, index) => {
              const r = results[index];
              const name = (field: string) => `items.${index}.${field}` as const;
              return (
                <TableRow key={id}>
                  <TableCell sx={{ ...cell, textAlign: 'center', pt: 1.25 }}>{index + 1}</TableCell>
                  <TableCell sx={cell}>
                    <Controller
                      control={control}
                      name={name('description') as `items.${number}.description`}
                      rules={{ required: 'Description is required' }}
                      render={({ field, fieldState }) => (
                        <ProductAutocomplete
                          value={field.value}
                          onTextChange={field.onChange}
                          error={!!fieldState.error}
                          helperText={fieldState.error?.message}
                          onProductSelected={(p: Product) => {
                            setValue(`items.${index}.description`, p.productName, { shouldValidate: true, shouldDirty: true });
                            setValue(`items.${index}.hsnSac`, p.hsnSacCode ?? '', { shouldDirty: true });
                            setValue(`items.${index}.unit`, p.unit, { shouldDirty: true, shouldValidate: true });
                            setValue(`items.${index}.gstRate`, p.gstRate, { shouldDirty: true, shouldValidate: true });
                            setValue(`items.${index}.rate`, p.defaultRate, { shouldDirty: true, shouldValidate: true });
                          }}
                        />
                      )}
                    />
                  </TableCell>
                  <TableCell sx={cell}>
                    <Controller
                      control={control}
                      name={name('hsnSac') as `items.${number}.hsnSac`}
                      render={({ field }) => <TextField {...field} sx={inputSx} inputProps={{ 'aria-label': 'HSN/SAC' }} />}
                    />
                  </TableCell>
                  <TableCell sx={cell}>
                    <Controller
                      control={control}
                      name={name('quantity') as `items.${number}.quantity`}
                      rules={{ validate: (v) => v > 0 || 'Quantity must be greater than 0' }}
                      render={({ field, fieldState }) => (
                        <Box title={fieldState.error?.message}>
                          <NumberInput
                            value={field.value}
                            onValueChange={field.onChange}
                            error={!!fieldState.error}
                            sx={inputSx}
                            inputProps={{ ...rightInput, step: '0.001', min: 0, 'aria-label': 'Quantity' }}
                          />
                        </Box>
                      )}
                    />
                  </TableCell>
                  <TableCell sx={cell}>
                    <Controller
                      control={control}
                      name={name('unit') as `items.${number}.unit`}
                      rules={{ required: 'Unit is required' }}
                      render={({ field, fieldState }) => (
                        <TextField {...field} error={!!fieldState.error} sx={inputSx} inputProps={{ list: 'unit-options', 'aria-label': 'Unit' }} />
                      )}
                    />
                  </TableCell>
                  <TableCell sx={cell}>
                    <Controller
                      control={control}
                      name={name('rate') as `items.${number}.rate`}
                      rules={{ validate: (v) => v >= 0 || 'Rate cannot be negative' }}
                      render={({ field, fieldState }) => (
                        <NumberInput
                          value={field.value}
                          onValueChange={field.onChange}
                          error={!!fieldState.error}
                          sx={inputSx}
                          inputProps={{ ...rightInput, step: '0.01', min: 0, 'aria-label': 'Rate' }}
                        />
                      )}
                    />
                  </TableCell>
                  <TableCell sx={cell}>
                    <Controller
                      control={control}
                      name={name('discountPercent') as `items.${number}.discountPercent`}
                      rules={{ validate: (v) => (v >= 0 && v <= 100) || 'Discount must be between 0 and 100' }}
                      render={({ field, fieldState }) => (
                        <NumberInput
                          value={field.value}
                          onValueChange={field.onChange}
                          error={!!fieldState.error}
                          sx={inputSx}
                          inputProps={{ ...rightInput, step: '0.01', min: 0, max: 100, 'aria-label': 'Discount percent' }}
                        />
                      )}
                    />
                  </TableCell>
                  <Amount value={r?.taxableAmount ?? 0} />
                  <Controller
                    control={control}
                    name={name('gstRate') as `items.${number}.gstRate`}
                    rules={{ validate: (v) => (v >= 0 && v <= 100) || 'GST rate must be between 0 and 100' }}
                    render={({ field, fieldState }) => (
                      <>
                        <TableCell sx={cell}>
                          <NumberInput
                            value={r?.cgstRate ?? 0}
                            onValueChange={(n) => field.onChange(n * 2)}
                            disabled={interState}
                            error={!!fieldState.error}
                            sx={inputSx}
                            inputProps={{ ...rightInput, step: '0.01', min: 0, max: 50, 'aria-label': 'CGST percent' }}
                          />
                        </TableCell>
                        <Amount value={r?.cgstAmount ?? 0} />
                        <TableCell sx={cell}>
                          <NumberInput
                            value={r?.sgstRate ?? 0}
                            onValueChange={(n) => field.onChange(n * 2)}
                            disabled={interState}
                            error={!!fieldState.error}
                            sx={inputSx}
                            inputProps={{ ...rightInput, step: '0.01', min: 0, max: 50, 'aria-label': 'SGST percent' }}
                          />
                        </TableCell>
                        <Amount value={r?.sgstAmount ?? 0} />
                        <TableCell sx={cell}>
                          <NumberInput
                            value={r?.igstRate ?? 0}
                            onValueChange={field.onChange}
                            disabled={!interState}
                            error={!!fieldState.error}
                            sx={inputSx}
                            inputProps={{ ...rightInput, step: '0.01', min: 0, max: 100, 'aria-label': 'IGST percent' }}
                          />
                        </TableCell>
                        <Amount value={r?.igstAmount ?? 0} />
                      </>
                    )}
                  />
                  <Amount value={r?.totalAmount ?? 0} bold />
                  <TableCell sx={{ ...cell, textAlign: 'center' }}>
                    <Tooltip title="Remove Item">
                      <span>
                        <IconButton
                          size="small"
                          color="error"
                          aria-label={`Remove Item ${index + 1}`}
                          onClick={() => onRemove(index)}
                          disabled={rowIds.length <= 1}
                        >
                          <DeleteIcon fontSize="small" />
                        </IconButton>
                      </span>
                    </Tooltip>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </TableContainer>
      <datalist id="unit-options">
        {['Nos', 'Kg', 'Gm', 'Ton', 'Qtl', 'Ltr', 'Mtr', 'Pcs', 'Box', 'Bag', 'Set', 'Sqft'].map((u) => (
          <option key={u} value={u} />
        ))}
      </datalist>
      <Button startIcon={<AddIcon />} onClick={onAdd} sx={{ mt: 1.5 }} variant="outlined">
        Add Item
      </Button>
    </>
  );
}
