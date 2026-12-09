import { Alert, Box, Button, Card, CardContent, TextField } from '@mui/material';
import { useMutation } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { useNavigate } from 'react-router-dom';
import { changePassword } from '../api/auth';
import PageHeader from '../components/common/PageHeader';
import { useAuth } from '../context/AuthContext';
import { useNotify } from '../context/NotifyContext';
import { applyFieldErrors, getErrorMessage } from '../utils/errors';

interface Form {
  currentPassword: string;
  newPassword: string;
  confirmPassword: string;
}

export default function ChangePasswordPage() {
  const { endSession } = useAuth();
  const { notify } = useNotify();
  const navigate = useNavigate();
  const { register, handleSubmit, setError, getValues, formState } = useForm<Form>({
    defaultValues: { currentPassword: '', newPassword: '', confirmPassword: '' },
  });

  const mutation = useMutation({
    mutationFn: (v: Form) => changePassword(v.currentPassword, v.newPassword),
    onSuccess: () => {
      notify('Password changed. Please sign in again with your new password.');
      endSession();
      navigate('/login', { replace: true });
    },
    onError: (err) => {
      applyFieldErrors(err, setError);
    },
  });

  const { errors } = formState;

  return (
    <>
      <PageHeader title="Change password" subtitle="You will be signed out after changing your password." />
      <Card sx={{ maxWidth: 520 }}>
        <CardContent>
          {mutation.isError && (
            <Alert severity="error" sx={{ mb: 2 }}>
              {getErrorMessage(mutation.error)}
            </Alert>
          )}
          <Box component="form" noValidate onSubmit={handleSubmit((v) => mutation.mutate(v))} sx={{ display: 'grid', gap: 2 }}>
            <TextField
              label="Current password"
              type="password"
              autoComplete="current-password"
              {...register('currentPassword', { required: 'Current password is required' })}
              error={!!errors.currentPassword}
              helperText={errors.currentPassword?.message}
            />
            <TextField
              label="New password"
              type="password"
              autoComplete="new-password"
              {...register('newPassword', {
                required: 'New password is required',
                minLength: { value: 12, message: 'Use at least 12 characters' },
                maxLength: { value: 72, message: 'Use at most 72 characters' },
              })}
              error={!!errors.newPassword}
              helperText={errors.newPassword?.message ?? '12–72 characters'}
            />
            <TextField
              label="Confirm new password"
              type="password"
              autoComplete="new-password"
              {...register('confirmPassword', {
                required: 'Please confirm the new password',
                validate: (v) => v === getValues('newPassword') || 'Passwords do not match',
              })}
              error={!!errors.confirmPassword}
              helperText={errors.confirmPassword?.message}
            />
            <Box sx={{ display: 'flex', gap: 1 }}>
              <Button type="submit" variant="contained" disabled={mutation.isPending}>
                Change password
              </Button>
              <Button onClick={() => navigate(-1)}>Cancel</Button>
            </Box>
          </Box>
        </CardContent>
      </Card>
    </>
  );
}
