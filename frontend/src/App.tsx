import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { Layout } from './components/Layout';
import { ProtectedRoute } from './components/ProtectedRoute';
import { AuthProvider } from './context/AuthContext';
import { LoginPage } from './pages/LoginPage';
import { RegisterPage } from './pages/RegisterPage';

function EventsDashboardPlaceholder() {
  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
      <h1 className="text-xl font-bold text-slate-900">Upcoming Events</h1>
      <p className="mt-1 text-sm text-slate-500">
        Browse and book upcoming events.
      </p>
    </section>
  );
}

function MyBookingsPlaceholder() {
  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
      <h1 className="text-xl font-bold text-slate-900">My Bookings</h1>
      <p className="mt-1 text-sm text-slate-500">
        View and manage your reserved tickets.
      </p>
    </section>
  );
}

function AdminPanelPlaceholder() {
  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
      <h1 className="text-xl font-bold text-slate-900">Admin Panel</h1>
      <p className="mt-1 text-sm text-slate-500">
        Manage events and seat inventory.
      </p>
    </section>
  );
}

/**
 * Application route tree exported separately so tests can mount inside a
 * `MemoryRouter` or via `BrowserRouter` in `App`.
 */
export function AppRoutes() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/register" element={<RegisterPage />} />

      <Route element={<ProtectedRoute />}>
        <Route element={<Layout />}>
          <Route path="/" element={<EventsDashboardPlaceholder />} />
          <Route path="/bookings" element={<MyBookingsPlaceholder />} />
          <Route element={<ProtectedRoute requireAdmin />}>
            <Route path="/admin" element={<AdminPanelPlaceholder />} />
          </Route>
        </Route>
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <AppRoutes />
      </AuthProvider>
    </BrowserRouter>
  );
}
