import { useEffect } from 'react';
import { Alert, Button, Dialog, DialogActions, DialogContent, DialogContentText, DialogTitle, TextField } from '@mui/material';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { resetUserPassword } from '../../api/auth';
import { useNotify } from '../../context/NotifyContext';
import type { UserAccount } from '../../types/api';
import { applyFieldErrors, getErrorMessage } from '../../utils/errors';

interface Props {
  user: UserAccount | null;
  onClose: () => void;
}

export default function ResetPasswordDialog({ user, onClose }: Props) {
  const queryClient = useQueryClient();
  const { notify } = useNotify();
  const { register, handleSubmit, reset, setError, formState } = useForm<{ newPassword: string }>({ defaultValues: { newPassword: '' } });

  useEffect(() => {
    if (user) reset({ newPassword: '' });
  }, [user, reset]);

  const mutation = useMutation({
    mutationFn: (v: { newPassword: string }) => resetUserPassword(user?.id as number, v.newPassword),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['users'] });
      notify(`Password reset for ${user?.username}. Their sessions were signed out.`);
      onClose();
    },
    onError: (err) => {
      applyFieldErrors(err, setError);
    },
  });

  return (
    <Dialog open={!!user} onClose={mutation.isPending ? undefined : onClose} maxWidth="xs">
      <form onSubmit={handleSubmit((v) => mutation.mutate(v))} noValidate>
        <DialogTitle>Reset password</DialogTitle>
        <DialogContent>
          <DialogContentText sx={{ mb: 2 }}>
            Set a new password for <strong>{user?.username}</strong>. Share it with them securely; all their sessions are signed out.
          </DialogContentText>
          {mutation.isError && (
            <Alert severity="error" sx={{ mb: 2 }}>
              {getErrorMessage(mutation.error)}
            </Alert>
          )}
          <TextField
            label="New password"
            type="password"
            autoComplete="new-password"
            autoFocus
            {...register('newPassword', {
              required: 'Password is required',
              minLength: { value: 12, message: 'Use at least 12 characters' },
              maxLength: { value: 72, message: 'Use at most 72 characters' },
            })}
            error={!!formState.errors.newPassword}
            helperText={formState.errors.newPassword?.message ?? '12–72 characters'}
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={onClose} disabled={mutation.isPending}>
            Cancel
          </Button>
          <Button type="submit" variant="contained" disabled={mutation.isPending}>
            Reset password
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  );
}
