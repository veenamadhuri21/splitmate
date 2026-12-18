import { useEffect, useState } from 'react';
import { getSuggestions } from '../../services/balanceService';
import { formatUnits } from '../../utils/expenseNumbers';
import ErrorDialog from '../ErrorDialog';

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
    <section id="balances" className="mt-6 rounded-xl border border-slate-200 bg-white p-6">
      <h2 className="text-xl font-bold">Group balances</h2>
      {loading && <p className="mt-4 text-slate-600">Loading balances...</p>}
      <ErrorDialog message={error} />
      {data && (
        <>
          <p className="mt-4 text-sm text-slate-600">Total expenses: INR {formatUnits(data.totalExpensesPaise)}</p>
          <ul className="mt-3 divide-y divide-slate-100">
            {data.balances.map((balance) => (
              <li key={balance.userId} className="flex flex-wrap justify-between gap-2 py-3">
                <span>{balance.name || balance.userId}</span>
                {balance.balancePaise > 0 ? (
                  <span className="text-emerald-700">To receive: INR {formatUnits(balance.balancePaise)}</span>
                ) : balance.balancePaise < 0 ? (
                  <span className="text-red-700">Owes: INR {formatUnits(-balance.balancePaise)}</span>
                ) : <span className="text-slate-600">Settled</span>}
              </li>
            ))}
          </ul>
          <h3 className="mt-5 font-semibold">Suggested transfers</h3>
          <p className="mt-1 text-sm text-slate-600">Recommendations only; these are not recorded payments.</p>
          {data.suggestions.length === 0 ? (
            <p className="mt-2 text-slate-600">No transfers suggested.</p>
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
