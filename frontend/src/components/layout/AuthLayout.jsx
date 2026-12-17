import { Link } from 'react-router-dom';

function AuthLayout({ title, children }) {
  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-50 px-4 py-10">
      <section className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        <Link
          to="/"
          className="mb-6 inline-block text-xl font-bold text-emerald-700"
        >
          SplitMate
        </Link>
        <h1 className="text-2xl font-bold text-slate-900">{title}</h1>
        {children}
      </section>
    </main>
  );
}

export default AuthLayout;
