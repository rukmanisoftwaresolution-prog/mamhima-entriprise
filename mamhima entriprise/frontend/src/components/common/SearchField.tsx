import { useEffect, useState } from 'react';
import { InputAdornment, TextField } from '@mui/material';
import SearchIcon from '@mui/icons-material/Search';
import { useDebounce } from '../../hooks/useDebounce';

interface Props {
  label: string;
  onSearch: (value: string) => void;
  initialValue?: string;
}

/** Text box that reports its value after the user stops typing. */
export default function SearchField({ label, onSearch, initialValue = '' }: Props) {
  const [value, setValue] = useState(initialValue);
  const debounced = useDebounce(value, 400);

  useEffect(() => {
    onSearch(debounced.trim());
  }, [debounced]);

  return (
    <TextField
      label={label}
      value={value}
      onChange={(e) => setValue(e.target.value)}
      InputProps={{
        startAdornment: (
          <InputAdornment position="start">
            <SearchIcon fontSize="small" />
          </InputAdornment>
        ),
      }}
      sx={{ maxWidth: { sm: 360 } }}
    />
  );
}
