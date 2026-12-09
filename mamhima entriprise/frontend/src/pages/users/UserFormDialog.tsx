import { useEffect } from 'react';
import { Alert, Button, Dialog, DialogActions, DialogContent, DialogTitle, FormControlLabel, Grid, MenuItem, Switch, TextField } from '@mui/material';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Controller, useForm } from 'react-hook-form';
import { createUser, updateUser } from '../../api/auth';
import { useNotify } from '../../context/NotifyContext';
import type { Role, UserAccount } from '../../types/api';
import { applyFieldErrors, getErrorMessage } from '../../utils/errors';

const ROLES: Role[] = ['ADMIN', 'ACCOUNTANT', 'VIEWER'];

interface FormValues {
  username: string;
  fullName: string;
  email: string;
  password: string;
  role: Role;
  enabled: boolean;
}

const toValues = (u?: UserAccount): FormValues => ({
  username: u?.username ?? '',
  fullName: u?.fullName ?? '',
  email: u?.email ?? '',
  password: '',
  role: u?.role ?? 'ACCOUNTANT',
  enabled: u?.enabled ?? true,
});

interface Props {
  open: boolean;
  user?: UserAccount;
  onClose: () => void;
}

export default function UserFormDialog({ open, user, onClose }: Props) {
  const queryClient = useQueryClient();
  const { notify } = useNotify();
  const editing = !!user;
  const { register, control, handleSubmit, reset, setError, formState } = useForm<FormValues>({ defaultValues: toValues(user) });
  const { errors } = formState;

  useEffect(() => {
    if (open) reset(toValues(user));
  }, [open, user, reset]);

  const mutation = useMutation({
    mutationFn: (v: FormValues) => {
      const email = v.email.trim() || undefined;
      return user
        ? updateUser(user.id, { fullName: v.fullName.trim(), email, role: v.role, enabled: v.enabled })
        : createUser({ username: v.username.trim(), fullName: v.fullName.trim(), email, password: v.password, role: v.role });
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['users'] });
      notify(editing ? 'User updated' : 'User created');
      onClose();
    },
    onError: (err) => {
      applyFieldErrors(err, setError);
    },
  });

  return (
    <Dialog open={open} onClose={mutation.isPending ? undefined : onClose} maxWidth="sm">
      <form onSubmit={handleSubmit((v) => mutation.mutate(v))} noValidate>
        <DialogTitle>{editing ? `Edit ${user?.username}` : 'Create user'}</DialogTitle>
        <DialogContent dividers>
          {mutation.isError && (
            <Alert severity="error" sx={{ mb: 2 }}>
              {getErrorMessage(mutation.error)}
            </Alert>
          )}
          <Grid container spacing={2}>
            {!editing && (
              <Grid item xs={12} sm={6}>
                <TextField label="Username *" autoComplete="off" {...register('username', { required: 'Username is required' })} error={!!errors.username} helperText={errors.username?.message} />
              </Grid>
            )}
            <Grid item xs={12} sm={editing ? 12 : 6}>
              <TextField label="Full name *" {...register('fullName', { required: 'Full name is required' })} error={!!errors.fullName} helperText={errors.fullName?.message} />
            </Grid>
            <Grid item xs={12} sm={6}>
              <TextField
                label="Email"
                type="email"
                {...register('email', { pattern: { value: /^[^\s@]+@[^\s@]+\.[^\s@]+$/, message: 'Invalid email' } })}
                error={!!errors.email}
                helperText={errors.email?.message}
              />
            </Grid>
            <Grid item xs={12} sm={6}>
              <Controller
                control={control}
                name="role"
                render={({ field }) => (
                  <TextField select label="Role *" {...field}>
                    {ROLES.map((r) => (
                      <MenuItem key={r} value={r}>
                        {r}
                      </MenuItem>
                    ))}
                  </TextField>
                )}
              />
            </Grid>
            {!editing && (
              <Grid item xs={12}>
                <TextField
                  label="Initial password *"
                  type="password"
                  autoComplete="new-password"
                  {...register('password', {
                    required: 'Password is required',
                    minLength: { value: 12, message: 'Use at least 12 characters' },
                    maxLength: { value: 72, message: 'Use at most 72 characters' },
                  })}
                  error={!!errors.password}
                  helperText={errors.password?.message ?? '12–72 characters'}
                />
              </Grid>
            )}
            {editing && (
              <Grid item xs={12}>
                <Controller
                  control={control}
                  name="enabled"
                  render={({ field }) => (
                    <FormControlLabel control={<Switch checked={field.value} onChange={(e) => field.onChange(e.target.checked)} />} label="Account enabled" />
                  )}
                />
              </Grid>
            )}
          </Grid>
        </DialogContent>
        <DialogActions>
          <Button onClick={onClose} disabled={mutation.isPending}>
            Cancel
          </Button>
          <Button type="submit" variant="contained" disabled={mutation.isPending}>
            {mutation.isPending ? 'Saving…' : 'Save'}
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  );
}
