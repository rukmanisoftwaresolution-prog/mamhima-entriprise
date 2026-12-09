import { useState, type FormEvent } from 'react';
import {
  AppBar,
  Avatar,
  Box,
  IconButton,
  InputBase,
  ListItemIcon,
  Menu,
  MenuItem,
  Toolbar,
  Tooltip,
  Typography,
  alpha,
} from '@mui/material';
import MenuIcon from '@mui/icons-material/Menu';
import SearchIcon from '@mui/icons-material/Search';
import DarkModeIcon from '@mui/icons-material/DarkModeOutlined';
import LightModeIcon from '@mui/icons-material/LightModeOutlined';
import LockResetIcon from '@mui/icons-material/LockReset';
import LogoutIcon from '@mui/icons-material/Logout';
import { useQuery } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { listCompanies } from '../../api/companies';
import { useAuth } from '../../context/AuthContext';
import { useThemeMode } from '../../context/ThemeModeContext';
import { DRAWER_WIDTH } from './Sidebar';

export default function Header({ onMenuClick }: { onMenuClick: () => void }) {
  const { user, logout } = useAuth();
  const { mode, toggle } = useThemeMode();
  const navigate = useNavigate();
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const [search, setSearch] = useState('');

  const companies = useQuery({ queryKey: ['companies'], queryFn: listCompanies, staleTime: 5 * 60_000 });
  const title = companies.data?.find((c) => c.active)?.companyName ?? companies.data?.[0]?.companyName ?? 'GST Billing';

  const submitSearch = (e: FormEvent) => {
    e.preventDefault();
    const q = search.trim();
    navigate(q ? `/invoices?invoiceNumber=${encodeURIComponent(q)}` : '/invoices');
    setSearch('');
  };

  const initials = (user?.fullName || user?.username || '?').charAt(0).toUpperCase();

  return (
    <AppBar
      position="fixed"
      color="inherit"
      elevation={0}
      sx={{
        width: { md: `calc(100% - ${DRAWER_WIDTH}px)` },
        ml: { md: `${DRAWER_WIDTH}px` },
        borderBottom: 1,
        borderColor: 'divider',
        bgcolor: 'background.paper',
      }}
    >
      <Toolbar sx={{ gap: 1 }}>
        <IconButton edge="start" aria-label="Open navigation menu" onClick={onMenuClick} sx={{ display: { md: 'none' } }}>
          <MenuIcon />
        </IconButton>
        <Typography variant="h6" noWrap sx={{ flexShrink: 1, minWidth: 0, display: { xs: 'none', sm: 'block' }, maxWidth: 280 }}>
          {title}
        </Typography>
        <Box
          component="form"
          role="search"
          onSubmit={submitSearch}
          sx={(theme) => ({
            flexGrow: 1,
            maxWidth: 420,
            ml: { sm: 2 },
            display: 'flex',
            alignItems: 'center',
            px: 1.5,
            borderRadius: 3,
            bgcolor: alpha(theme.palette.text.primary, 0.06),
          })}
        >
          <SearchIcon fontSize="small" sx={{ mr: 1, color: 'text.secondary' }} />
          <InputBase
            fullWidth
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search invoice number…"
            inputProps={{ 'aria-label': 'Quick search invoices by number' }}
            sx={{ py: 0.5 }}
          />
        </Box>
        <Box sx={{ flexGrow: 1 }} />
        <Tooltip title={mode === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}>
          <IconButton onClick={toggle} aria-label="Toggle dark mode">
            {mode === 'dark' ? <LightModeIcon /> : <DarkModeIcon />}
          </IconButton>
        </Tooltip>
        <Tooltip title={user ? `${user.fullName} (${user.role})` : 'Account'}>
          <IconButton onClick={(e) => setAnchor(e.currentTarget)} aria-label="Open user menu" aria-haspopup="menu">
            <Avatar sx={{ width: 34, height: 34, bgcolor: 'secondary.main', fontSize: 16 }}>{initials}</Avatar>
          </IconButton>
        </Tooltip>
        <Menu anchorEl={anchor} open={!!anchor} onClose={() => setAnchor(null)}>
          <Box sx={{ px: 2, py: 1 }}>
            <Typography variant="subtitle2">{user?.fullName}</Typography>
            <Typography variant="caption" color="text.secondary">
              {user?.username} · {user?.role}
            </Typography>
          </Box>
          <MenuItem
            onClick={() => {
              setAnchor(null);
              navigate('/change-password');
            }}
          >
            <ListItemIcon>
              <LockResetIcon fontSize="small" />
            </ListItemIcon>
            Change password
          </MenuItem>
          <MenuItem
            onClick={() => {
              setAnchor(null);
              void logout().then(() => navigate('/login', { replace: true }));
            }}
          >
            <ListItemIcon>
              <LogoutIcon fontSize="small" />
            </ListItemIcon>
            Log out
          </MenuItem>
        </Menu>
      </Toolbar>
    </AppBar>
  );
}
