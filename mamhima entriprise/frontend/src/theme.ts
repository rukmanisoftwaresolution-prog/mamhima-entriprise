import { createTheme, type Theme } from '@mui/material/styles';
import type { PaletteMode } from '@mui/material';

export function createAppTheme(mode: PaletteMode): Theme {
  const dark = mode === 'dark';
  return createTheme({
    palette: {
      mode,
      primary: { main: dark ? '#64b5f6' : '#1565c0' },
      secondary: { main: dark ? '#4db6ac' : '#00897b' },
      background: dark ? { default: '#0e1621', paper: '#162231' } : { default: '#f3f6fb', paper: '#ffffff' },
    },
    shape: { borderRadius: 12 },
    typography: {
      fontFamily: '"Inter", "Roboto", "Segoe UI", "Helvetica Neue", Arial, sans-serif',
      h4: { fontWeight: 700 },
      h5: { fontWeight: 700 },
      h6: { fontWeight: 600 },
      button: { textTransform: 'none', fontWeight: 600 },
    },
    components: {
      MuiCard: {
        defaultProps: { elevation: 0 },
        styleOverrides: { root: ({ theme }) => ({ border: `1px solid ${theme.palette.divider}` }) },
      },
      MuiPaper: { styleOverrides: { root: { backgroundImage: 'none' } } },
      MuiButton: { defaultProps: { disableElevation: true } },
      // Forms fill inputs programmatically (react-hook-form reset/setValue); always-shrunk labels never overlap the values.
      MuiTextField: { defaultProps: { size: 'small', fullWidth: true, InputLabelProps: { shrink: true } } },
      MuiTableCell: {
        styleOverrides: {
          head: ({ theme }) => ({
            fontWeight: 700,
            backgroundColor: theme.palette.mode === 'dark' ? '#1d2d41' : '#eaf1fb',
            whiteSpace: 'nowrap',
          }),
        },
      },
      MuiDialog: { defaultProps: { fullWidth: true } },
    },
  });
}
