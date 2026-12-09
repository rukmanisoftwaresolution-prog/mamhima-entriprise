import { useState } from 'react';
import { Alert, Button, Card, Chip, IconButton, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, Tooltip, alpha } from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import EditIcon from '@mui/icons-material/EditOutlined';
import KeyIcon from '@mui/icons-material/VpnKeyOutlined';
import { useQuery } from '@tanstack/react-query';
import { listUsers } from '../../api/auth';
import { EmptyState, TableSkeletonRows } from '../../components/common/EmptyState';
import PageHeader from '../../components/common/PageHeader';
import QueryError from '../../components/common/QueryError';
import { useAuth } from '../../context/AuthContext';
import type { UserAccount } from '../../types/api';
import ResetPasswordDialog from './ResetPasswordDialog';
import UserFormDialog from './UserFormDialog';

export default function UsersPage() {
  const { user: me } = useAuth();
  const { data, isLoading, error, refetch } = useQuery({ queryKey: ['users'], queryFn: listUsers });
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<UserAccount | undefined>();
  const [resetting, setResetting] = useState<UserAccount | null>(null);

  const pending = data?.filter((u) => u.passwordResetRequested) ?? [];

  const openForm = (u?: UserAccount) => {
    setEditing(u);
    setFormOpen(true);
  };

  return (
    <>
      <PageHeader
        title="Users"
        subtitle="Manage accounts, roles and password resets"
        actions={
          <Button variant="contained" startIcon={<AddIcon />} onClick={() => openForm()}>
            Create user
          </Button>
        }
      />
      {pending.length > 0 && (
        <Alert severity="warning" sx={{ mb: 2 }}>
          {pending.length === 1 ? '1 account has' : `${pending.length} accounts have`} requested a password reset: {pending.map((u) => u.username).join(', ')}.
        </Alert>
      )}
      {error ? (
        <QueryError error={error} onRetry={() => void refetch()} />
      ) : (
        <Card>
          <TableContainer>
            <Table size="small" aria-label="Users">
              <TableHead>
                <TableRow>
                  <TableCell>Username</TableCell>
                  <TableCell>Full name</TableCell>
                  <TableCell>Email</TableCell>
                  <TableCell>Role</TableCell>
                  <TableCell>Status</TableCell>
                  <TableCell align="right">Actions</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {isLoading ? (
                  <TableSkeletonRows columns={6} />
                ) : (
                  data?.map((u) => (
                    <TableRow key={u.id} hover sx={u.passwordResetRequested ? { bgcolor: (t) => alpha(t.palette.warning.main, 0.16) } : undefined}>
                      <TableCell sx={{ fontWeight: 600 }}>
                        {u.username}
                        {u.username === me?.username && ' (you)'}
                      </TableCell>
                      <TableCell>{u.fullName}</TableCell>
                      <TableCell>{u.email || '—'}</TableCell>
                      <TableCell>
                        <Chip size="small" label={u.role} color={u.role === 'ADMIN' ? 'primary' : 'default'} />
                      </TableCell>
                      <TableCell sx={{ whiteSpace: 'nowrap' }}>
                        <Chip size="small" label={u.enabled ? 'Enabled' : 'Disabled'} color={u.enabled ? 'success' : 'default'} sx={{ mr: 0.5 }} />
                        {u.passwordResetRequested && <Chip size="small" color="warning" label="Reset requested" />}
                      </TableCell>
                      <TableCell align="right" sx={{ whiteSpace: 'nowrap' }}>
                        <Tooltip title="Edit">
                          <IconButton size="small" aria-label={`Edit ${u.username}`} onClick={() => openForm(u)}>
                            <EditIcon fontSize="small" />
                          </IconButton>
                        </Tooltip>
                        <Tooltip title="Reset password">
                          <IconButton size="small" aria-label={`Reset password for ${u.username}`} onClick={() => setResetting(u)}>
                            <KeyIcon fontSize="small" />
                          </IconButton>
                        </Tooltip>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </TableContainer>
          {!isLoading && data?.length === 0 && <EmptyState title="No users" />}
        </Card>
      )}
      <UserFormDialog open={formOpen} user={editing} onClose={() => setFormOpen(false)} />
      <ResetPasswordDialog user={resetting} onClose={() => setResetting(null)} />
    </>
  );
}
