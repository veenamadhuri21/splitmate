import { useEffect, useState } from 'react';
import { getSuggestions } from '../../services/balanceService';
import { formatUnits } from '../../utils/expenseNumbers';

function GroupBalances({ groupId, revision }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    setData(null);
    getSuggestions(groupId)
      .then((result) => {
        if (active) setData(result);
      })
      .catch((requestError) => {
        if (active) setError(requestError.response?.data?.message || 'Unable to load balances and suggestions');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, [groupId, revision]);

  const names = new Map(data?.balances.map((balance) => [balance.userId, balance.name]) || []);

  return (
    <section className="mt-6 rounded-xl border border-slate-200 bg-white p-6">
      <h2 className="text-xl font-bold">Expense-only balances</h2>
      <p className="mt-2 text-sm text-slate-600">
        Settlement history is not included. These balances and suggestions do not confirm what is currently owed.
      </p>
      {loading && <p className="mt-4 text-slate-600">Loading balances...</p>}
      {error && <p role="alert" className="mt-4 text-red-700">{error}</p>}
      {data && (
        <>
          <p className="mt-4 text-sm text-slate-600">Total expenses: INR {formatUnits(data.totalExpensesPaise)}</p>
          <ul className="mt-3 divide-y divide-slate-100">
            {data.balances.map((balance) => (
              <li key={balance.userId} className="flex flex-wrap justify-between gap-2 py-3">
                <span>{balance.name || balance.userId}</span>
                {balance.balancePaise > 0 ? (
                  <span className="text-emerald-700">Expense credit: INR {formatUnits(balance.balancePaise)}</span>
                ) : balance.balancePaise < 0 ? (
                  <span className="text-red-700">Expense debit: INR {formatUnits(-balance.balancePaise)}</span>
                ) : <span className="text-slate-600">No expense balance</span>}
              </li>
            ))}
          </ul>
          <h3 className="mt-5 font-semibold">Suggested transfers from expenses</h3>
          {data.suggestions.length === 0 ? (
            <p className="mt-2 text-slate-600">No transfers suggested from expenses.</p>
          ) : (
            <ul className="mt-2 space-y-2">
              {data.suggestions.map((suggestion, index) => (
                <li key={`${suggestion.fromUser}-${suggestion.toUser}-${index}`}>
                  {names.get(suggestion.fromUser) || suggestion.fromUser} to {names.get(suggestion.toUser) || suggestion.toUser}: INR {formatUnits(suggestion.amountPaise)}
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </section>
  );
}

export default GroupBalances;
