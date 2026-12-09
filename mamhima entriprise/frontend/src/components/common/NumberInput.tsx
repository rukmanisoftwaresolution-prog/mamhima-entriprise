import { useEffect, useState } from 'react';
import { TextField, type TextFieldProps } from '@mui/material';

type Props = Omit<TextFieldProps, 'value' | 'onChange' | 'type'> & {
  value: number;
  onValueChange: (value: number) => void;
};

/** Numeric text field that keeps the raw text while typing ("2." or empty) and reports a number. */
export default function NumberInput({ value, onValueChange, inputProps, ...rest }: Props) {
  const [text, setText] = useState(String(value));

  useEffect(() => {
    setText((current) => (Number(current) === value && current !== '' ? current : String(value)));
  }, [value]);

  return (
    <TextField
      {...rest}
      type="number"
      value={text}
      inputProps={{ inputMode: 'decimal', ...inputProps }}
      onChange={(e) => {
        setText(e.target.value);
        const parsed = e.target.value === '' ? 0 : Number(e.target.value);
        onValueChange(Number.isFinite(parsed) ? parsed : 0);
      }}
      onFocus={(e) => e.target.select()}
    />
  );
}
