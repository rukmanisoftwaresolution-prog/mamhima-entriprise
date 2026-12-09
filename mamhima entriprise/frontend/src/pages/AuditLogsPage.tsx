import { useState } from 'react';
import { Box, Card, Table, TableBody, TableCell, TableContainer, TableHead, TablePagination, TableRow } from '@mui/material';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { listAuditLogs } from '../api/reports';
import { EmptyState, TableSkeletonRows } from '../components/common/EmptyState';
import PageHeader from '../components/common/PageHeader';
import QueryError from '../components/common/QueryError';
import SearchField from '../components/common/SearchField';
import { formatDateTime } from '../utils/dates';

export default function AuditLogsPage() {
  const [q, setQ] = useState('');
  const [page, setPage] = useState(0);
  const [size, setSize] = useState(20);

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['audit-logs', q, page, size],
    queryFn: () => listAuditLogs({ q: q || undefined, page, size }),
    placeholderData: keepPreviousData,
  });

  return (
    <>
      <PageHeader title="Audit logs" subtitle="Changes, sign-ins, payments and PDF generation" />
      <Box sx={{ mb: 2 }}>
        <SearchField
          label="Search user, action, entity or details"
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
            <Table size="small" aria-label="Audit logs">
              <TableHead>
                <TableRow>
                  <TableCell>Time</TableCell>
                  <TableCell>User</TableCell>
                  <TableCell>Action</TableCell>
                  <TableCell>Entity</TableCell>
                  <TableCell>Details</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {isLoading ? (
                  <TableSkeletonRows columns={5} />
                ) : (
                  data?.content.map((log) => (
                    <TableRow key={log.id} hover>
                      <TableCell sx={{ whiteSpace: 'nowrap' }}>{formatDateTime(log.timestamp)}</TableCell>
                      <TableCell>{log.username}</TableCell>
                      <TableCell>{log.action}</TableCell>
                      <TableCell sx={{ whiteSpace: 'nowrap' }}>
                        {log.entityType ?? '—'}
                        {log.entityId !== null && log.entityId !== undefined ? ` #${log.entityId}` : ''}
                      </TableCell>
                      <TableCell sx={{ minWidth: 240, wordBreak: 'break-word' }}>{log.details ?? '—'}</TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </TableContainer>
          {!isLoading && data?.content.length === 0 && <EmptyState title="No audit entries found" />}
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
    </>
  );
}
