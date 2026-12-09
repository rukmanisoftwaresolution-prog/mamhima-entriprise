import { useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  IconButton,
  InputAdornment,
  Link,
  TextField,
  Typography,
} from '@mui/material';
import ReceiptIcon from '@mui/icons-material/ReceiptLong';
import VisibilityIcon from '@mui/icons-material/Visibility';
import VisibilityOffIcon from '@mui/icons-material/VisibilityOff';
import { useMutation } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { Navigate, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { forgotPassword } from '../api/auth';
import { useAuth } from '../context/AuthContext';
import { applyFieldErrors, getErrorMessage } from '../utils/errors';

interface LoginForm {
  username: string;
  password: string;
}

function ForgotPasswordDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { register, handleSubmit, reset, formState } = useForm<{ username: string }>({ defaultValues: { username: '' } });
  const [done, setDone] = useState(false);
  const mutation = useMutation({
    mutationFn: (v: { username: string }) => forgotPassword(v.username.trim()),
    onSuccess: () => setDone(true),
  });

  const close = () => {
    onClose();
    setDone(false);
    reset();
    mutation.reset();
  };

  return (
    <Dialog open={open} onClose={close} maxWidth="xs">
      <form onSubmit={handleSubmit((v) => mutation.mutate(v))} noValidate>
        <DialogTitle>Forgot password</DialogTitle>
        <DialogContent>
          {done ? (
            <Alert severity="info">If the account exists, an administrator has been notified to reset your password.</Alert>
          ) : (
            <>
              <DialogContentText sx={{ mb: 2 }}>Enter your username and an administrator will be asked to reset your password.</DialogContentText>
              <TextField
                label="Username"
                autoFocus
                autoComplete="username"
                {...register('username', { required: 'Username is required' })}
                error={!!formState.errors.username}
                helperText={formState.errors.username?.message}
              />
              {mutation.isError && (
                <Alert severity="error" sx={{ mt: 2 }}>
                  {getErrorMessage(mutation.error)}
                </Alert>
              )}
            </>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={close}>{done ? 'Close' : 'Cancel'}</Button>
          {!done && (
            <Button type="submit" variant="contained" disabled={mutation.isPending}>
              Request reset
            </Button>
          )}
        </DialogActions>
      </form>
    </Dialog>
  );
}

export default function LoginPage() {
  const { user, login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [params] = useSearchParams();
  const [showPassword, setShowPassword] = useState(false);
  const [forgotOpen, setForgotOpen] = useState(false);
  const { register, handleSubmit, setError, formState } = useForm<LoginForm>({ defaultValues: { username: '', password: '' } });

  const mutation = useMutation({
    mutationFn: (v: LoginForm) => login(v.username.trim(), v.password),
    onSuccess: () => {
      const from = (location.state as { from?: string } | null)?.from;
      navigate(from && from !== '/login' ? from : '/', { replace: true });
    },
    onError: (err) => {
      applyFieldErrors(err, setError);
    },
  });

  if (user) return <Navigate to="/" replace />;

  return (
    <Box
      sx={{
        minHeight: '100vh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        p: 2,
        background: (t) =>
          t.palette.mode === 'dark'
            ? 'linear-gradient(135deg, #0e1621 0%, #12303a 100%)'
            : 'linear-gradient(135deg, #e3f0ff 0%, #d9f3ef 100%)',
      }}
    >
      <Card sx={{ width: '100%', maxWidth: 420 }}>
        <CardContent sx={{ p: { xs: 3, sm: 4 } }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, mb: 3 }}>
            <ReceiptIcon color="primary" fontSize="large" />
            <Box>
              <Typography variant="h5" component="h1">
                GST Billing
              </Typography>
              <Typography variant="body2" color="text.secondary">
                Sign in to continue
              </Typography>
            </Box>
          </Box>
          {params.get('expired') && !mutation.isError && (
            <Alert severity="warning" sx={{ mb: 2 }}>
              Your session has ended. Please sign in again.
            </Alert>
          )}
          {mutation.isError && (
            <Alert severity="error" sx={{ mb: 2 }}>
              {getErrorMessage(mutation.error)}
            </Alert>
          )}
          <Box component="form" noValidate onSubmit={handleSubmit((v) => mutation.mutate(v))} sx={{ display: 'grid', gap: 2 }}>
            <TextField
              label="Username"
              autoComplete="username"
              autoFocus
              {...register('username', { required: 'Username is required' })}
              error={!!formState.errors.username}
              helperText={formState.errors.username?.message}
            />
            <TextField
              label="Password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="current-password"
              {...register('password', { required: 'Password is required' })}
              error={!!formState.errors.password}
              helperText={formState.errors.password?.message}
              InputProps={{
                endAdornment: (
                  <InputAdornment position="end">
                    <IconButton
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      onClick={() => setShowPassword((s) => !s)}
                      edge="end"
                      size="small"
                    >
                      {showPassword ? <VisibilityOffIcon fontSize="small" /> : <VisibilityIcon fontSize="small" />}
                    </IconButton>
                  </InputAdornment>
                ),
              }}
            />
            <Button type="submit" variant="contained" size="large" disabled={mutation.isPending}>
              {mutation.isPending ? <CircularProgress size={24} aria-label="Signing in" /> : 'Sign in'}
            </Button>
            <Link component="button" type="button" variant="body2" onClick={() => setForgotOpen(true)} sx={{ justifySelf: 'center' }}>
              Forgot password?
            </Link>
          </Box>
        </CardContent>
      </Card>
      <ForgotPasswordDialog open={forgotOpen} onClose={() => setForgotOpen(false)} />
    </Box>
  );
}
