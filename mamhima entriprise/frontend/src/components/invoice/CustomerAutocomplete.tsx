import { useState } from 'react';
import { Autocomplete, Box, CircularProgress, TextField, Typography } from '@mui/material';
import { useQuery } from '@tanstack/react-query';
import { listCustomers } from '../../api/customers';
import { useDebounce } from '../../hooks/useDebounce';
import type { Customer } from '../../types/api';

interface Props {
  value: Customer | null;
  onChange: (customer: Customer | null) => void;
  error?: boolean;
  helperText?: string;
  label?: string;
}

export default function CustomerAutocomplete({ value, onChange, error, helperText, label = 'Customer *' }: Props) {
  const [input, setInput] = useState('');
  const debounced = useDebounce(input.trim(), 300);

  const { data, isFetching } = useQuery({
    queryKey: ['customers', 'lookup', debounced],
    queryFn: () => listCustomers({ q: debounced || undefined, page: 0, size: 20 }),
    staleTime: 30_000,
  });

  return (
    <Autocomplete<Customer>
      value={value}
      onChange={(_, selected) => onChange(selected)}
      inputValue={input}
      onInputChange={(_, text) => setInput(text)}
      options={data?.content ?? []}
      filterOptions={(options) => options}
      isOptionEqualToValue={(a, b) => a.id === b.id}
      getOptionLabel={(c) => (c.companyName ? `${c.customerName} — ${c.companyName}` : c.customerName)}
      loading={isFetching}
      noOptionsText="No customers found"
      renderOption={(props, option) => (
        <li {...props} key={option.id}>
          <Box>
            <Typography variant="body2">{option.customerName}{option.companyName ? ` — ${option.companyName}` : ''}</Typography>
            <Typography variant="caption" color="text.secondary">
              {option.customerCode} · {option.gstNumber ?? 'No GSTIN'} · {option.mobileNumber ?? ''}
            </Typography>
          </Box>
        </li>
      )}
      renderInput={(params) => (
        <TextField
          {...params}
          label={label}
          error={error}
          helperText={helperText}
          InputProps={{
            ...params.InputProps,
            endAdornment: (
              <>
                {isFetching ? <CircularProgress size={16} /> : null}
                {params.InputProps.endAdornment}
              </>
            ),
          }}
        />
      )}
    />
  );
}
