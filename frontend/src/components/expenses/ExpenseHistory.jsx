import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { listExpenses } from '../../services/expenseService';
import { formatUnits } from '../../utils/expenseNumbers';
import ExpenseForm from './ExpenseForm';
import ErrorDialog from '../ErrorDialog';

function ExpenseHistory({ group, onExpenseSaved }) {
  const [expenses, setExpenses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [formKey, setFormKey] = useState(0);
  const [historyRevision, setHistoryRevision] = useState(0);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    listExpenses(group.id).then((data) => {
      if (active) setExpenses(data);
    }).catch((requestError) => {
      if (active) setError(requestError.response?.data?.message || 'Unable to load expenses');
    }).finally(() => {
      if (active) setLoading(false);
    });
    return () => { active = false; };
  }, [group.id, historyRevision]);

  function onSaved() {
    setLoading(true);
    setHistoryRevision((current) => current + 1);
    setFormKey((current) => current + 1);
    setSuccess('Expense added successfully');
    onExpenseSaved();
  }

  return (
    <section id="expenses" className="mt-6 rounded-xl border border-slate-200 bg-white p-6">
      <h2 className="text-xl font-bold">Expenses</h2>
      {success && <p role="status" className="mt-3 text-emerald-700">{success}</p>}
      <ExpenseForm key={formKey} group={group} onSaved={onSaved} />
      <h3 className="mt-6 font-semibold">Expense history</h3>
      {loading ? <p>Loading expenses...</p> : error ? <ErrorDialog message={error} /> : expenses.length === 0 ? <p>No expenses yet.</p> : (
        <ul className="mt-3 divide-y divide-slate-100">
          {expenses.map((expense) => (
            <li key={expense._id} className="py-3">
              <Link to={`/expenses/${expense._id}`} className="font-semibold text-emerald-700">{expense.title}</Link>
              <p className="text-sm text-slate-600">INR {formatUnits(expense.amountPaise)} · {expense.expenseDate.slice(0, 10)} · Paid by {expense.paidBy?.name || 'Unknown user'}</p>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export default ExpenseHistory;
