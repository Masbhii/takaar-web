import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { BrowserRouter, Navigate, Route, Routes, useParams } from 'react-router-dom';
import { AuthProvider } from './auth/AuthContext';
import { ProtectedRoute } from './auth/ProtectedRoute';
import { Layout } from './components/Layout';
import { ToastProvider } from './components/ToastContext';
import { AlertsPage } from './features/alerts/AlertsPage';
import { LoginPage } from './features/auth/LoginPage';
import { DashboardPage } from './features/dashboard/DashboardPage';
import { GuidePage } from './features/guide/GuidePage';
import { ItemDetailPage } from './features/items/ItemDetailPage';
import { ItemsPage } from './features/items/ItemsPage';
import { LabelsPage } from './features/labels/LabelsPage';
import { LandingPage } from './features/landing/LandingPage';
import { MasterDataPage } from './features/masterData/MasterDataPage';
import { MovementsPage } from './features/movements/MovementsPage';
import { OpnameListPage } from './features/opname/OpnameListPage';
import { OpnameSessionPage } from './features/opname/OpnameSessionPage';

function createQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 15_000,
        retry: 1,
        refetchOnWindowFocus: false,
      },
    },
  });
}

function LegacyItemDetailRedirect() {
  const { id } = useParams<{ id: string }>();
  return <Navigate to={`/app/items/${id ?? ''}`} replace />;
}

function LegacyOpnameDetailRedirect() {
  const { id } = useParams<{ id: string }>();
  return <Navigate to={`/app/opname/${id ?? ''}`} replace />;
}

export function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<LandingPage />} />
      <Route path="/login" element={<LoginPage />} />

      <Route path="/app" element={<ProtectedRoute />}>
        <Route element={<Layout />}>
          <Route index element={<DashboardPage />} />
          <Route path="items" element={<ItemsPage />} />
          <Route path="items/:id" element={<ItemDetailPage />} />
          <Route path="movements" element={<MovementsPage />} />
          <Route path="alerts" element={<AlertsPage />} />
          <Route path="opname" element={<OpnameListPage />} />
          <Route path="opname/:id" element={<OpnameSessionPage />} />
          <Route path="labels" element={<LabelsPage />} />
          <Route element={<ProtectedRoute allowedRoles={['ADMIN']} />}>
            <Route path="master-data" element={<MasterDataPage />} />
          </Route>
          <Route path="guide" element={<GuidePage />} />
        </Route>
      </Route>

      {/* Legacy bookmark redirects */}
      <Route path="/items" element={<Navigate to="/app/items" replace />} />
      <Route path="/items/:id" element={<LegacyItemDetailRedirect />} />
      <Route path="/movements" element={<Navigate to="/app/movements" replace />} />
      <Route path="/alerts" element={<Navigate to="/app/alerts" replace />} />
      <Route path="/opname" element={<Navigate to="/app/opname" replace />} />
      <Route path="/opname/:id" element={<LegacyOpnameDetailRedirect />} />
      <Route path="/labels" element={<Navigate to="/app/labels" replace />} />
      <Route path="/master-data" element={<Navigate to="/app/master-data" replace />} />
      <Route path="/guide" element={<Navigate to="/app/guide" replace />} />

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

const defaultQueryClient = createQueryClient();

export function App() {
  return (
    <QueryClientProvider client={defaultQueryClient}>
      <ToastProvider>
        <AuthProvider>
          <BrowserRouter>
            <AppRoutes />
          </BrowserRouter>
        </AuthProvider>
      </ToastProvider>
    </QueryClientProvider>
  );
}
