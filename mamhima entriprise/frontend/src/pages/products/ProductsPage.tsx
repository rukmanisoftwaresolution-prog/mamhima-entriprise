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
import { deleteProduct, listProducts } from '../../api/products';
import ConfirmDialog from '../../components/common/ConfirmDialog';
import { EmptyState, TableSkeletonRows } from '../../components/common/EmptyState';
import PageHeader from '../../components/common/PageHeader';
import QueryError from '../../components/common/QueryError';
import SearchField from '../../components/common/SearchField';
import { useNotify } from '../../context/NotifyContext';
import type { Product } from '../../types/api';
import { formatAmount, formatNumber } from '../../utils/format';
import ProductFormDialog from './ProductFormDialog';

export default function ProductsPage() {
  const queryClient = useQueryClient();
  const { notify, notifyError } = useNotify();
  const [q, setQ] = useState('');
  const [page, setPage] = useState(0);
  const [size, setSize] = useState(20);
  const [editing, setEditing] = useState<Product | undefined>();
  const [formOpen, setFormOpen] = useState(false);
  const [deleting, setDeleting] = useState<Product | null>(null);

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['products', 'list', q, page, size],
    queryFn: () => listProducts({ q: q || undefined, page, size }),
    placeholderData: keepPreviousData,
  });

  const remove = useMutation({
    mutationFn: (id: number) => deleteProduct(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['products'] });
      notify('Product deleted');
      setDeleting(null);
    },
    onError: (err) => {
      notifyError(err);
      setDeleting(null);
    },
  });

  const openForm = (product?: Product) => {
    setEditing(product);
    setFormOpen(true);
  };

  return (
    <>
      <PageHeader
        title="Products"
        subtitle="Goods and services with HSN/SAC, GST rate and default rate"
        actions={
          <Button variant="contained" startIcon={<AddIcon />} onClick={() => openForm()}>
            Add product
          </Button>
        }
      />
      <Box sx={{ mb: 2 }}>
        <SearchField
          label="Search name or code"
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
            <Table size="small" aria-label="Products">
              <TableHead>
                <TableRow>
                  <TableCell>Code</TableCell>
                  <TableCell>Product</TableCell>
                  <TableCell>HSN/SAC</TableCell>
                  <TableCell>Unit</TableCell>
                  <TableCell align="right">GST %</TableCell>
                  <TableCell align="right">Default rate (₹)</TableCell>
                  <TableCell align="right">Actions</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {isLoading ? (
                  <TableSkeletonRows columns={7} />
                ) : (
                  data?.content.map((p) => (
                    <TableRow key={p.id} hover>
                      <TableCell>{p.productCode}</TableCell>
                      <TableCell>{p.productName}</TableCell>
                      <TableCell>{p.hsnSacCode ?? '—'}</TableCell>
                      <TableCell>{p.unit}</TableCell>
                      <TableCell align="right">{formatNumber(p.gstRate)}</TableCell>
                      <TableCell align="right">{formatAmount(p.defaultRate)}</TableCell>
                      <TableCell align="right" sx={{ whiteSpace: 'nowrap' }}>
                        <Tooltip title="Edit">
                          <IconButton size="small" aria-label={`Edit ${p.productName}`} onClick={() => openForm(p)}>
                            <EditIcon fontSize="small" />
                          </IconButton>
                        </Tooltip>
                        <Tooltip title="Delete">
                          <IconButton size="small" color="error" aria-label={`Delete ${p.productName}`} onClick={() => setDeleting(p)}>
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
            <EmptyState title="No products found" description={q ? 'Try a different search term.' : 'Add a product to speed up invoice entry.'} />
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
      <ProductFormDialog open={formOpen} product={editing} onClose={() => setFormOpen(false)} />
      <ConfirmDialog
        open={!!deleting}
        title="Delete product"
        message={`Delete ${deleting?.productName ?? 'this product'}?`}
        confirmLabel="Delete"
        loading={remove.isPending}
        onClose={() => setDeleting(null)}
        onConfirm={() => deleting?.id && remove.mutate(deleting.id)}
      />
    </>
  );
}
