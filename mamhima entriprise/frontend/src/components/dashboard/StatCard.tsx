import type { ReactNode } from 'react';
import { Box, Card, CardContent, Skeleton, Typography } from '@mui/material';

interface Props {
  label: string;
  value?: string;
  icon: ReactNode;
  color: string;
  loading?: boolean;
}

export default function StatCard({ label, value, icon, color, loading }: Props) {
  return (
    <Card sx={{ height: '100%' }}>
      <CardContent sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
        <Box
          sx={{
            width: 48,
            height: 48,
            borderRadius: 2,
            display: 'grid',
            placeItems: 'center',
            color: '#fff',
            bgcolor: color,
            flexShrink: 0,
          }}
        >
          {icon}
        </Box>
        <Box sx={{ minWidth: 0 }}>
          <Typography variant="body2" color="text.secondary" noWrap>
            {label}
          </Typography>
          {loading ? (
            <Skeleton width={120} height={32} />
          ) : (
            <Typography variant="h6" noWrap component="p">
              {value}
            </Typography>
          )}
        </Box>
      </CardContent>
    </Card>
  );
}
