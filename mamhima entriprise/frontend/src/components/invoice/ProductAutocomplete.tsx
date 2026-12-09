import { useState } from 'react';
import { Autocomplete, CircularProgress, TextField, Typography, Box } from '@mui/material';
import { useQuery } from '@tanstack/react-query';
import { listProducts } from '../../api/products';
import { useDebounce } from '../../hooks/useDebounce';
import type { Product } from '../../types/api';

interface Props {
  value: string;
  onTextChange: (text: string) => void;
  onProductSelected: (product: Product) => void;
  error?: boolean;
  helperText?: string;
}

/** Free-text description field that can also pick a product from the catalogue. */
export default function ProductAutocomplete({ value, onTextChange, onProductSelected, error, helperText }: Props) {
  const [open, setOpen] = useState(false);
  const debounced = useDebounce(value.trim(), 300);

  const { data, isFetching } = useQuery({
    queryKey: ['products', 'lookup', debounced],
    queryFn: () => listProducts({ q: debounced || undefined, page: 0, size: 10 }),
    enabled: open,
    staleTime: 30_000,
  });

  return (
    <Autocomplete<Product, false, false, true>
      freeSolo
      open={open}
      onOpen={() => setOpen(true)}
      onClose={() => setOpen(false)}
      options={data?.content ?? []}
      filterOptions={(options) => options}
      getOptionLabel={(option) => (typeof option === 'string' ? option : option.productName)}
      value={null}
      inputValue={value}
      onInputChange={(_, text, reason) => {
        if (reason === 'input' || reason === 'clear') onTextChange(text);
      }}
      onChange={(_, selected) => {
        if (selected && typeof selected !== 'string') onProductSelected(selected);
      }}
      loading={isFetching}
      renderOption={(props, option) => (
        <li {...props} key={option.id}>
          <Box>
            <Typography variant="body2">{option.productName}</Typography>
            <Typography variant="caption" color="text.secondary">
              {option.productCode} · HSN {option.hsnSacCode ?? '—'} · GST {option.gstRate}% · ₹{option.defaultRate}/{option.unit}
            </Typography>
          </Box>
        </li>
      )}
      renderInput={(params) => (
        <TextField
          {...params}
          placeholder="Type or pick a product"
          error={error}
          helperText={helperText}
          inputProps={{ ...params.inputProps, 'aria-label': 'Description of goods' }}
          InputProps={{
            ...params.InputProps,
            endAdornment: (
              <>
                {isFetching ? <CircularProgress size={14} /> : null}
                {params.InputProps.endAdornment}
              </>
            ),
          }}
        />
      )}
      sx={{ minWidth: 240 }}
    />
  );
}
