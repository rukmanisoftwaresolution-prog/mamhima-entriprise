import type { ReactNode } from 'react';
import { Card, CardContent, Grid, Skeleton, Typography, useTheme } from '@mui/material';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { Dashboard } from '../../types/api';
import { formatMonthLabel } from '../../utils/dates';
import { formatCompact, formatMoney } from '../../utils/format';
import { EmptyState } from '../common/EmptyState';

function ChartCard({ title, loading, empty, children }: { title: string; loading: boolean; empty: boolean; children: ReactNode }) {
  return (
    <Card sx={{ height: '100%' }}>
      <CardContent>
        <Typography variant="h6" component="h2" gutterBottom>
          {title}
        </Typography>
        {loading ? (
          <Skeleton variant="rounded" height={280} />
        ) : empty ? (
          <EmptyState title="No data yet" description="Charts appear once invoices are created." />
        ) : (
          children
        )}
      </CardContent>
    </Card>
  );
}

function useChartStyle() {
  const theme = useTheme();
  return {
    grid: theme.palette.divider,
    axis: theme.palette.text.secondary,
    tooltip: {
      backgroundColor: theme.palette.background.paper,
      border: `1px solid ${theme.palette.divider}`,
      borderRadius: 8,
      color: theme.palette.text.primary,
    },
    primary: theme.palette.primary.main,
    secondary: theme.palette.secondary.main,
    warning: theme.palette.warning.main,
    info: theme.palette.info.main,
    success: theme.palette.success.main,
  };
}

interface Props {
  data?: Dashboard;
  loading: boolean;
}

export default function DashboardCharts({ data, loading }: Props) {
  const c = useChartStyle();
  const monthly = (data?.monthlyRevenueTrend ?? []).map((m) => ({ ...m, month: formatMonthLabel(m.label) }));
  const customers = data?.customerRevenueTrend ?? [];
  const status = (data?.paymentStatusTrend ?? []).map((m) => ({ ...m, month: formatMonthLabel(m.label) }));

  return (
    <Grid container spacing={2}>
      <Grid item xs={12} lg={7}>
      <ChartCard title="Monthly Revenue Trend" loading={loading} empty={monthly.length === 0}>
        <ResponsiveContainer width="100%" height={300}>
          <AreaChart data={monthly} margin={{ top: 8, right: 16, left: 0, bottom: 0 }}>
            <defs>
              <linearGradient id="revenueFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor={c.primary} stopOpacity={0.5} />
                <stop offset="95%" stopColor={c.primary} stopOpacity={0.05} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke={c.grid} />
            <XAxis dataKey="month" stroke={c.axis} tick={{ fontSize: 12 }} />
            <YAxis stroke={c.axis} tick={{ fontSize: 12 }} tickFormatter={formatCompact} width={56} />
            <Tooltip formatter={(v: number) => formatMoney(v)} contentStyle={c.tooltip} />
            <Area type="monotone" dataKey="revenue" name="Revenue" stroke={c.primary} strokeWidth={2} fill="url(#revenueFill)" />
          </AreaChart>
        </ResponsiveContainer>
      </ChartCard>
      </Grid>

      <Grid item xs={12} lg={5}>
      <ChartCard title="Customer Revenue Trend (Top 10)" loading={loading} empty={customers.length === 0}>
        <ResponsiveContainer width="100%" height={Math.max(260, customers.length * 36 + 40)}>
          <BarChart data={customers} layout="vertical" margin={{ top: 8, right: 16, left: 8, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke={c.grid} horizontal={false} />
            <XAxis type="number" stroke={c.axis} tick={{ fontSize: 12 }} tickFormatter={formatCompact} />
            <YAxis
              type="category"
              dataKey="customerName"
              stroke={c.axis}
              tick={{ fontSize: 12 }}
              width={110}
              tickFormatter={(v: string) => (v.length > 16 ? `${v.slice(0, 15)}…` : v)}
            />
            <Tooltip formatter={(v: number) => formatMoney(v)} contentStyle={c.tooltip} cursor={{ fill: 'transparent' }} />
            <Bar dataKey="revenue" name="Revenue" fill={c.secondary} radius={[0, 6, 6, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </ChartCard>
      </Grid>

      <Grid item xs={12}>
      <ChartCard title="Payment Status Trend" loading={loading} empty={status.length === 0}>
        <ResponsiveContainer width="100%" height={300}>
          <BarChart data={status} margin={{ top: 8, right: 16, left: 0, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke={c.grid} />
            <XAxis dataKey="month" stroke={c.axis} tick={{ fontSize: 12 }} />
            <YAxis stroke={c.axis} tick={{ fontSize: 12 }} allowDecimals={false} width={40} />
            <Tooltip contentStyle={c.tooltip} cursor={{ fill: 'transparent' }} />
            <Legend />
            <Bar dataKey="pending" name="Pending" stackId="s" fill={c.warning} />
            <Bar dataKey="partialPaid" name="Partial paid" stackId="s" fill={c.info} />
            <Bar dataKey="paid" name="Paid" stackId="s" fill={c.success} radius={[4, 4, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </ChartCard>
      </Grid>
    </Grid>
  );
}
