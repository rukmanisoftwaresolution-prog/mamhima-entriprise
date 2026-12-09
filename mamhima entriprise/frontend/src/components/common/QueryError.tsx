import { Alert, Button } from '@mui/material';
import { getErrorMessage } from '../../utils/errors';

export default function QueryError({ error, onRetry }: { error: unknown; onRetry?: () => void }) {
  return (
    <Alert
      severity="error"
      action={
        onRetry && (
          <Button color="inherit" size="small" onClick={onRetry}>
            Retry
          </Button>
        )
      }
    >
      {getErrorMessage(error)}
    </Alert>
  );
}
