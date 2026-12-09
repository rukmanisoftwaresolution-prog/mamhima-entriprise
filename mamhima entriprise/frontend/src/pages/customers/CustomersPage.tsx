import { useState } from 'react';
import {
  Box,
  Button,
  Card,
  IconButton,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TablePagination,
  TableRow,
  Tooltip,
} from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import EditIcon from '@mui/icons-material/EditOutlined';
import DeleteIcon from '@mui/icons-material/DeleteOutline';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { deleteCustomer, listCustomers } from '../../api/customers';
import ConfirmDialog from '../../components/common/ConfirmDialog';
import { EmptyState, TableSkeletonRows } from '../../components/common/EmptyState';
import PageHeader from '../../components/common/PageHeader';
import QueryError from '../../components/common/QueryError';
import SearchField from '../../components/common/SearchField';
import { useNotify } from '../../context/NotifyContext';
import type { Customer } from '../../types/api';
import CustomerFormDialog from './CustomerFormDialog';

export default function CustomersPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { notify, notifyError } = useNotify();
  const [q, setQ] = useState('');
  const [page, setPage] = useState(0);
  const [size, setSize] = useState(20);
  const [editing, setEditing] = useState<Customer | undefined>();
  const [formOpen, setFormOpen] = useState(false);
  const [deleting, setDeleting] = useState<Customer | null>(null);

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['customers', 'list', q, page, size],
    queryFn: () => listCustomers({ q: q || undefined, page, size }),
    placeholderData: keepPreviousData,
  });

  const remove = useMutation({
    mutationFn: (id: number) => deleteCustomer(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['customers'] });
      notify('Customer deleted');
      setDeleting(null);
    },
    onError: (err) => {
      notifyError(err);
      setDeleting(null);
    },
  });

  const openForm = (customer?: Customer) => {
    setEditing(customer);
    setFormOpen(true);
  };

  return (
    <>
      <PageHeader
        title="Customers"
        subtitle="Manage customers, credit terms and addresses"
        actions={
          <Button variant="contained" startIcon={<AddIcon />} onClick={() => openForm()}>
            Add customer
          </Button>
        }
      />
      <Box sx={{ mb: 2 }}>
        <SearchField
          label="Search name, company, code, GSTIN, mobile"
          onSearch={(value) => {
            setQ(value);
            setPage(0);
          }}
        />
      </Box>
      {error ? (
        <QueryError error={error} onRetry={() => void refetch()} />
      ) : (
        <Card>
          <TableContainer>
            <Table size="small" aria-label="Customers">
              <TableHead>
                <TableRow>
                  <TableCell>Code</TableCell>
                  <TableCell>Customer</TableCell>
                  <TableCell>Company</TableCell>
                  <TableCell>GSTIN</TableCell>
                  <TableCell>Mobile</TableCell>
                  <TableCell align="right">Credit days</TableCell>
                  <TableCell align="right">Actions</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {isLoading ? (
                  <TableSkeletonRows columns={7} />
                ) : (
                  data?.content.map((c) => (
                    <TableRow key={c.id} hover sx={{ cursor: 'pointer' }} onClick={() => navigate(`/customers/${c.id}`)}>
                      <TableCell>{c.customerCode}</TableCell>
                      <TableCell>{c.customerName}</TableCell>
                      <TableCell>{c.companyName ?? '—'}</TableCell>
                      <TableCell>{c.gstNumber ?? '—'}</TableCell>
                      <TableCell>{c.mobileNumber ?? '—'}</TableCell>
                      <TableCell align="right">{c.creditDays}</TableCell>
                      <TableCell align="right" onClick={(e) => e.stopPropagation()} sx={{ whiteSpace: 'nowrap' }}>
                        <Tooltip title="Edit">
                          <IconButton size="small" aria-label={`Edit ${c.customerName}`} onClick={() => openForm(c)}>
                            <EditIcon fontSize="small" />
                          </IconButton>
                        </Tooltip>
                        <Tooltip title="Delete">
                          <IconButton size="small" color="error" aria-label={`Delete ${c.customerName}`} onClick={() => setDeleting(c)}>
                            <DeleteIcon fontSize="small" />
                          </IconButton>
                        </Tooltip>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </TableContainer>
          {!isLoading && data?.content.length === 0 && (
            <EmptyState
              title="No customers found"
              description={q ? 'Try a different search term.' : 'Add your first customer to start invoicing.'}
            />
          )}
          <TablePagination
            component="div"
            count={data?.totalElements ?? 0}
            page={data?.page ?? page}
            rowsPerPage={size}
            rowsPerPageOptions={[10, 20, 50, 100]}
            onPageChange={(_, p) => setPage(p)}
            onRowsPerPageChange={(e) => {
              setSize(Number(e.target.value));
              setPage(0);
            }}
          />
        </Card>
      )}
      <CustomerFormDialog open={formOpen} customer={editing} onClose={() => setFormOpen(false)} />
      <ConfirmDialog
        open={!!deleting}
        title="Delete customer"
        message={`Delete ${deleting?.customerName ?? 'this customer'}? Customers with invoices cannot be deleted.`}
        confirmLabel="Delete"
        loading={remove.isPending}
        onClose={() => setDeleting(null)}
        onConfirm={() => deleting?.id && remove.mutate(deleting.id)}
      />
    </>
  );
}
