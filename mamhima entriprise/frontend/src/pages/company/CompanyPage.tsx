import { useEffect, useState } from 'react';
import { Box, Button, Card, Chip, Grid, List, ListItemButton, ListItemText, Skeleton } from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import { useQuery } from '@tanstack/react-query';
import { listCompanies } from '../../api/companies';
import { EmptyState } from '../../components/common/EmptyState';
import PageHeader from '../../components/common/PageHeader';
import QueryError from '../../components/common/QueryError';
import { useAuth } from '../../context/AuthContext';
import CompanyForm from './CompanyForm';

export default function CompanyPage() {
  const { isAdmin } = useAuth();
  const { data, isLoading, error, refetch } = useQuery({ queryKey: ['companies'], queryFn: listCompanies });
  const [selected, setSelected] = useState<number | 'new' | null>(null);

  useEffect(() => {
    if (selected === null && data && data.length > 0) setSelected(data[0].id ?? null);
  }, [data, selected]);

  if (error) return <QueryError error={error} onRetry={() => void refetch()} />;

  const current = typeof selected === 'number' ? data?.find((c) => c.id === selected) : undefined;
  const showForm = selected === 'new' || !!current;

  return (
    <>
      <PageHeader
        title="Company Settings"
        subtitle="Companies, bank details, logo and signature used on invoices"
        actions={
          isAdmin && (
            <Button variant="contained" startIcon={<AddIcon />} onClick={() => setSelected('new')}>
              Add another company
            </Button>
          )
        }
      />
      {isLoading ? (
        <Skeleton variant="rounded" height={360} />
      ) : (
        <Grid container spacing={2}>
          <Grid item xs={12} md={3}>
            <Card>
              <List dense aria-label="Companies" disablePadding>
                {data?.map((c) => (
                  <ListItemButton key={c.id} selected={selected === c.id} onClick={() => setSelected(c.id ?? null)}>
                    <ListItemText primary={c.companyName} secondary={c.gstin} primaryTypographyProps={{ noWrap: true }} />
                    {!c.active && <Chip size="small" label="Inactive" />}
                  </ListItemButton>
                ))}
                {selected === 'new' && (
                  <ListItemButton selected>
                    <ListItemText primary="New company" />
                  </ListItemButton>
                )}
              </List>
              {data?.length === 0 && selected !== 'new' && <EmptyState title="No companies yet" />}
            </Card>
          </Grid>
          <Grid item xs={12} md={9}>
            {showForm ? (
              <Box>
                <CompanyForm
                  key={selected === 'new' ? 'new' : current?.id}
                  company={current}
                  editable={isAdmin}
                  onSaved={(saved) => setSelected(saved.id ?? null)}
                />
              </Box>
            ) : (
              <EmptyState
                title="No company configured"
                description={isAdmin ? 'Add your first company to start invoicing.' : 'Ask an administrator to add a company.'}
              />
            )}
          </Grid>
        </Grid>
      )}
    </>
  );
}
