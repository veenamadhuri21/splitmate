import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

function Profile() {
  const { user } = useAuth();

  return (
    <main className="min-h-screen bg-slate-50 px-6 py-10">
      <section className="mx-auto max-w-xl rounded-xl border border-slate-200 bg-white p-6">
        <Link to="/dashboard" className="text-sm font-semibold text-emerald-700">
          Back to dashboard
        </Link>
        <h1 className="mt-4 text-3xl font-bold text-slate-900">Profile</h1>
        <dl className="mt-6 space-y-4">
          <div>
            <dt className="text-sm text-slate-500">Name</dt>
            <dd className="font-medium text-slate-900">{user?.name}</dd>
          </div>
          <div>
            <dt className="text-sm text-slate-500">Email</dt>
            <dd className="font-medium text-slate-900">{user?.email}</dd>
          </div>
        </dl>
      </section>
    </main>
  );
}

export default Profile;
