import type { ReactNode } from 'react';
import DashboardIcon from '@mui/icons-material/SpaceDashboardOutlined';
import ReceiptIcon from '@mui/icons-material/ReceiptLongOutlined';
import PeopleIcon from '@mui/icons-material/PeopleAltOutlined';
import InventoryIcon from '@mui/icons-material/Inventory2Outlined';
import AssessmentIcon from '@mui/icons-material/AssessmentOutlined';
import BusinessIcon from '@mui/icons-material/BusinessOutlined';
import AdminIcon from '@mui/icons-material/AdminPanelSettingsOutlined';
import HistoryIcon from '@mui/icons-material/HistoryOutlined';
import type { Role } from '../../types/api';

export interface NavItem {
  label: string;
  to: string;
  icon: ReactNode;
  roles: Role[];
}

const ALL: Role[] = ['ADMIN', 'ACCOUNTANT', 'VIEWER'];
const WRITERS: Role[] = ['ADMIN', 'ACCOUNTANT'];

export const NAV_ITEMS: NavItem[] = [
  { label: 'Dashboard', to: '/', icon: <DashboardIcon />, roles: ALL },
  { label: 'Invoices', to: '/invoices', icon: <ReceiptIcon />, roles: ALL },
  { label: 'Customers', to: '/customers', icon: <PeopleIcon />, roles: WRITERS },
  { label: 'Products', to: '/products', icon: <InventoryIcon />, roles: WRITERS },
  { label: 'Reports', to: '/reports', icon: <AssessmentIcon />, roles: ALL },
  { label: 'Company Settings', to: '/company', icon: <BusinessIcon />, roles: ALL },
  { label: 'Users', to: '/users', icon: <AdminIcon />, roles: ['ADMIN'] },
  { label: 'Audit Logs', to: '/audit-logs', icon: <HistoryIcon />, roles: ['ADMIN'] },
];
