import { Outlet } from 'react-router-dom';
import { Navbar } from './Navbar';

/**
 * Shared page shell wrapping authenticated routes with the top navigation bar.
 */
export function Layout() {
  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <Navbar />
      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <Outlet />
      </main>
    </div>
  );
}
