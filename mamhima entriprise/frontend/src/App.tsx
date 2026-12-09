import { lazy } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import AppLayout from './components/layout/AppLayout';
import { RequireAuth, RequireRole } from './components/auth/RequireAuth';
import LoginPage from './pages/LoginPage';

const DashboardPage = lazy(() => import('./pages/DashboardPage'));
const CustomersPage = lazy(() => import('./pages/customers/CustomersPage'));
const CustomerProfilePage = lazy(() => import('./pages/customers/CustomerProfilePage'));
const ProductsPage = lazy(() => import('./pages/products/ProductsPage'));
const InvoicesPage = lazy(() => import('./pages/invoices/InvoicesPage'));
const InvoiceFormPage = lazy(() => import('./pages/invoices/InvoiceFormPage'));
const InvoiceDetailPage = lazy(() => import('./pages/invoices/InvoiceDetailPage'));
const ReportsPage = lazy(() => import('./pages/reports/ReportsPage'));
const CompanyPage = lazy(() => import('./pages/company/CompanyPage'));
const UsersPage = lazy(() => import('./pages/users/UsersPage'));
const AuditLogsPage = lazy(() => import('./pages/AuditLogsPage'));
const ChangePasswordPage = lazy(() => import('./pages/ChangePasswordPage'));

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route element={<RequireAuth />}>
        <Route element={<AppLayout />}>
          <Route index element={<DashboardPage />} />
          <Route path="invoices" element={<InvoicesPage />} />
          <Route path="invoices/:id" element={<InvoiceDetailPage />} />
          <Route path="reports" element={<ReportsPage />} />
          <Route path="company" element={<CompanyPage />} />
          <Route path="change-password" element={<ChangePasswordPage />} />

          <Route element={<RequireRole roles={['ADMIN', 'ACCOUNTANT']} />}>
            <Route path="customers" element={<CustomersPage />} />
            <Route path="customers/:id" element={<CustomerProfilePage />} />
            <Route path="products" element={<ProductsPage />} />
            <Route path="invoices/new" element={<InvoiceFormPage />} />
            <Route path="invoices/:id/edit" element={<InvoiceFormPage />} />
          </Route>

          <Route element={<RequireRole roles={['ADMIN']} />}>
            <Route path="users" element={<UsersPage />} />
            <Route path="audit-logs" element={<AuditLogsPage />} />
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Route>
    </Routes>
  );
}
