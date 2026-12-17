import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

function Dashboard() {
  const { user, logout } = useAuth();

  async function handleLogout() {
    await logout();
  }

  return (
    <main className="min-h-screen bg-slate-50 px-6 py-10">
      <div className="mx-auto max-w-5xl">
        <header className="flex items-center justify-between">
          <h1 className="text-3xl font-bold text-slate-900">Dashboard</h1>
          <nav className="flex items-center gap-4">
            <Link to="/profile" className="text-emerald-700">
              Profile
            </Link>
            <Link to="/groups" className="text-emerald-700">
              Groups
            </Link>
            <button
              type="button"
              onClick={handleLogout}
              className="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm font-semibold"
            >
              Log out
            </button>
          </nav>
        </header>
        <p className="mt-6 text-slate-600">
          Welcome, {user?.name}. Group and financial summaries will be added in
          later phases.
        </p>
      </div>
    </main>
  );
}

export default Dashboard;
