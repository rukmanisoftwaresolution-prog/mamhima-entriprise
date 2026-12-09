import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import { Alert, Snackbar } from '@mui/material';
import { getErrorMessage } from '../utils/errors';

type Severity = 'success' | 'error' | 'info' | 'warning';

interface NotifyValue {
  notify: (message: string, severity?: Severity) => void;
  notifyError: (err: unknown) => void;
}

interface Message {
  key: number;
  text: string;
  severity: Severity;
}

const NotifyContext = createContext<NotifyValue | undefined>(undefined);

export function NotifyProvider({ children }: { children: ReactNode }) {
  const [message, setMessage] = useState<Message | null>(null);
  const [open, setOpen] = useState(false);

  const notify = useCallback((text: string, severity: Severity = 'success') => {
    setMessage({ key: Date.now(), text, severity });
    setOpen(true);
  }, []);

  const notifyError = useCallback((err: unknown) => notify(getErrorMessage(err), 'error'), [notify]);
  const value = useMemo(() => ({ notify, notifyError }), [notify, notifyError]);

  return (
    <NotifyContext.Provider value={value}>
      {children}
      <Snackbar
        key={message?.key}
        open={open}
        autoHideDuration={5000}
        onClose={(_, reason) => reason !== 'clickaway' && setOpen(false)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
      >
        <Alert severity={message?.severity ?? 'info'} variant="filled" onClose={() => setOpen(false)} sx={{ width: '100%' }}>
          {message?.text}
        </Alert>
      </Snackbar>
    </NotifyContext.Provider>
  );
}

export function useNotify(): NotifyValue {
  const ctx = useContext(NotifyContext);
  if (!ctx) throw new Error('useNotify must be used inside NotifyProvider');
  return ctx;
}
