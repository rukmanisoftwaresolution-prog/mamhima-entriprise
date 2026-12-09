import { Button, Grid } from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import TodayIcon from '@mui/icons-material/Today';
import CalendarMonthIcon from '@mui/icons-material/CalendarMonth';
import TrendingUpIcon from '@mui/icons-material/TrendingUp';
import ReceiptIcon from '@mui/icons-material/ReceiptLong';
import PaymentsIcon from '@mui/icons-material/Payments';
import PendingActionsIcon from '@mui/icons-material/PendingActions';
import AccountBalanceIcon from '@mui/icons-material/AccountBalance';
import { useQuery } from '@tanstack/react-query';
import { Link as RouterLink } from 'react-router-dom';
import { getDashboard } from '../api/reports';
import DashboardCharts from '../components/dashboard/DashboardCharts';
import StatCard from '../components/dashboard/StatCard';
import PageHeader from '../components/common/PageHeader';
import QueryError from '../components/common/QueryError';
import { useAuth } from '../context/AuthContext';
import { formatMoney } from '../utils/format';

export default function DashboardPage() {
  const { canWrite } = useAuth();
  const { data, isLoading, error, refetch } = useQuery({ queryKey: ['dashboard'], queryFn: getDashboard });

  const cards = [
    { label: "Today's Revenue", value: data?.todayRevenue, icon: <TodayIcon />, color: '#1565c0' },
    { label: 'Monthly Revenue', value: data?.monthlyRevenue, icon: <CalendarMonthIcon />, color: '#00897b' },
    { label: 'Total Revenue', value: data?.totalRevenue, icon: <TrendingUpIcon />, color: '#5e35b1' },
    { label: 'Total Invoice Amount', value: data?.totalInvoiceAmount, icon: <ReceiptIcon />, color: '#0277bd' },
    { label: 'Total Received', value: data?.totalReceived, icon: <PaymentsIcon />, color: '#2e7d32' },
    { label: 'Outstanding', value: data?.outstandingAmount, icon: <PendingActionsIcon />, color: '#ef6c00' },
    { label: 'GST Liability', value: data?.gstLiability, icon: <AccountBalanceIcon />, color: '#c62828' },
  ];

  return (
    <>
      <PageHeader
        title="Dashboard"
        subtitle="Cancelled invoices are excluded from all figures"
        actions={
          canWrite && (
            <Button variant="contained" startIcon={<AddIcon />} component={RouterLink} to="/invoices/new">
              New Invoice
            </Button>
          )
        }
      />
      {error ? (
        <QueryError error={error} onRetry={() => void refetch()} />
      ) : (
        <Grid container spacing={2} sx={{ mb: 2 }}>
          {cards.map((card) => (
            <Grid item xs={12} sm={6} lg={3} key={card.label}>
              <StatCard
                label={card.label}
                value={card.value === undefined ? undefined : formatMoney(card.value)}
                icon={card.icon}
                color={card.color}
                loading={isLoading}
              />
            </Grid>
          ))}
        </Grid>
      )}
      {!error && <DashboardCharts data={data} loading={isLoading} />}
    </>
  );
}
