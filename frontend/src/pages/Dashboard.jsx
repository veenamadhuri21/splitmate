import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { getDashboardSummary } from '../services/dashboardService';
import { formatUnits } from '../utils/expenseNumbers';

function Dashboard() {
  const { user } = useAuth();
  const [summary, setSummary] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    getDashboardSummary().then((data) => {
      if (active) setSummary(data);
    }).catch((requestError) => {
      if (active) setError(requestError.response?.data?.message || 'Unable to load your dashboard. Please try again.');
    }).finally(() => {
      if (active) setLoading(false);
    });
    return () => { active = false; };
  }, []);

  return (
    <main className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
      <h1 className="text-3xl font-bold text-slate-900">Dashboard</h1>
      <p className="mt-2 text-slate-600">Welcome, {user.name}.</p>
      {loading && <p className="mt-6" role="status">Loading dashboard...</p>}
      {error && <p className="mt-6 rounded-md bg-red-50 p-4 text-red-700" role="alert">{error}</p>}
      {summary && (
        <>
          <div className="mt-6 grid gap-4 sm:grid-cols-3">
            <section className="rounded-xl border bg-white p-5"><h2 className="text-sm text-slate-600">You owe</h2><p className="mt-2 text-2xl font-bold text-red-700">INR {formatUnits(summary.totalOwesPaise)}</p></section>
            <section className="rounded-xl border bg-white p-5"><h2 className="text-sm text-slate-600">You are owed</h2><p className="mt-2 text-2xl font-bold text-emerald-700">INR {formatUnits(summary.totalOwedPaise)}</p></section>
            <section className="rounded-xl border bg-white p-5"><h2 className="text-sm text-slate-600">Joined groups</h2><p className="mt-2 text-2xl font-bold">{summary.groupCount}</p></section>
          </div>
          <section className="mt-6 rounded-xl border bg-white p-5">
            <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="text-xl font-bold">My groups</h2><Link to="/groups" className="text-emerald-700">Manage groups</Link></div>
            {summary.groups.length === 0 ? <p className="mt-3 text-slate-600">You have not joined any groups.</p> : (
              <ul className="mt-3 divide-y">{summary.groups.map((group) => <li key={group.id} className="py-2"><Link className="text-emerald-700" to={`/groups/${group.id}`}>{group.name}</Link></li>)}</ul>
            )}
          </section>
          <div className="mt-6 grid gap-4 md:grid-cols-2">
            <section className="rounded-xl border bg-white p-5">
              <h2 className="text-xl font-bold">Recent expenses</h2>
              {summary.recentExpenses.length === 0 ? <p className="mt-3 text-slate-600">No expenses yet.</p> : (
                <ul className="mt-3 divide-y">{summary.recentExpenses.map((expense) => <li className="py-3" key={expense.id}>
                  <Link className="font-semibold text-emerald-700" to={`/expenses/${expense.id}`}>{expense.title}</Link>
                  <p className="text-sm text-slate-600">{expense.groupName} · INR {formatUnits(expense.amountPaise)} · {expense.date.slice(0, 10)} · Paid by {expense.paidBy}</p>
                </li>)}</ul>
              )}
            </section>
            <section className="rounded-xl border bg-white p-5">
              <h2 className="text-xl font-bold">Recent settlements</h2>
              {summary.recentSettlements.length === 0 ? <p className="mt-3 text-slate-600">No recorded settlements.</p> : (
                <ul className="mt-3 divide-y">{summary.recentSettlements.map((settlement) => <li className="py-3" key={settlement.id}>
                  <Link className="font-semibold text-emerald-700" to={`/groups/${settlement.groupId}#settlements`}>{settlement.groupName}</Link>
                  <p className="text-sm text-slate-600">{settlement.fromUser} to {settlement.toUser} · INR {formatUnits(settlement.amountPaise)} · {settlement.date.slice(0, 10)}</p>
                </li>)}</ul>
              )}
            </section>
          </div>
        </>
      )}
    </main>
  );
}

export default Dashboard;
