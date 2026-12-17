import { useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';

function AppLayout() {
  const { logout } = useAuth();
  const navigate = useNavigate();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function handleLogout() {
    setBusy(true);
    setError('');
    try {
      await logout();
      navigate('/login', { replace: true });
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Unable to log out. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  const linkClass = ({ isActive }) =>
    `rounded-md px-3 py-2 text-sm font-semibold ${isActive ? 'bg-emerald-100 text-emerald-800' : 'text-slate-700 hover:bg-slate-100'}`;

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <NavLink to="/dashboard" className="text-xl font-bold text-emerald-700">SplitMate</NavLink>
          <nav aria-label="Main navigation" className="flex flex-wrap items-center gap-1">
            <NavLink to="/dashboard" className={linkClass}>Dashboard</NavLink>
            <NavLink to="/groups" className={linkClass}>My Groups</NavLink>
            <NavLink to="/profile" className={linkClass}>Profile</NavLink>
            <button type="button" onClick={handleLogout} disabled={busy} className="rounded-md px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-60">
              {busy ? 'Logging out...' : 'Log out'}
            </button>
          </nav>
        </div>
        {error && <p role="alert" className="mx-auto max-w-5xl px-6 pb-3 text-sm text-red-700">{error}</p>}
      </header>
      <Outlet />
    </div>
  );
}

export default AppLayout;
