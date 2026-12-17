import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import ExpenseForm from '../components/expenses/ExpenseForm';
import { deleteExpense, getExpense } from '../services/expenseService';
import { getGroup } from '../services/groupService';
import { listSettlements } from '../services/settlementService';
import { formatUnits, userId } from '../utils/expenseNumbers';

function ExpenseDetails() {
  const { expenseId } = useParams();
  const navigate = useNavigate();
  const [expense, setExpense] = useState(null);
  const [group, setGroup] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [editing, setEditing] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [hasSettlements, setHasSettlements] = useState(false);
  const [success, setSuccess] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    setExpense(null);
    setGroup(null);
    setEditing(false);
    setConfirming(false);
    setSuccess('');
    async function load() {
      try {
        const data = await getExpense(expenseId);
        const currentGroup = await getGroup(userId(data.groupId));
        const settlements = await listSettlements(currentGroup.id);
        if (active) {
          setExpense(data);
          setGroup(currentGroup);
          setHasSettlements(settlements.length > 0);
        }
      } catch (requestError) {
        if (active) setError(requestError.response?.data?.message || 'Unable to load expense');
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => { active = false; };
  }, [expenseId]);

  async function handleDelete() {
    setError('');
    setBusy(true);
    try {
      await deleteExpense(expenseId);
      navigate(`/groups/${group.id}`, { replace: true, state: { notice: 'Expense deleted successfully' } });
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Unable to delete expense');
      if (requestError.response?.status === 409) setHasSettlements(true);
    } finally {
      setBusy(false);
    }
  }

  if (loading) return <main className="p-6">Loading expense...</main>;
  if (!expense || !group) return <main className="p-6"><p role="alert">{error}</p><Link to="/groups">Back to groups</Link></main>;
  return (
    <main className="min-h-screen bg-slate-50 p-6">
      <section className="mx-auto max-w-3xl rounded-xl bg-white p-6">
        <Link className="text-emerald-700" to={`/groups/${group.id}`}>Back to group</Link>
        <h1 className="mt-4 text-3xl font-bold">{expense.title}</h1>
        {error && <p role="alert" className="mt-3 text-red-700">{error}</p>}
        {success && <p role="status" className="mt-3 text-emerald-700">{success}</p>}
        <p className="mt-2">{expense.description || 'No description'}</p>
        <p>INR {formatUnits(expense.amountPaise)} · {expense.expenseDate.slice(0, 10)}</p>
        <p>Paid by {expense.paidBy?.name || 'Unknown user'} · {expense.splitType} split</p>
        <h2 className="mt-4 font-semibold">Shares</h2>
        <ul>{expense.participants.map((item) => (
          <li key={userId(item.userId)}>{item.userId?.name || 'Unknown user'}: INR {formatUnits(item.amountPaise)}{expense.splitType === 'percentage' ? ` (${formatUnits(item.percentageBasisPoints)}%)` : ''}</li>
        ))}</ul>
        <p className="mt-4 text-sm text-slate-600">{hasSettlements ? 'A settlement has been recorded, so this expense cannot be edited or deleted.' : 'Expenses cannot be edited or deleted after a settlement has been recorded.'}</p>
        <div className="mt-4 flex gap-3">
          <button type="button" disabled={hasSettlements} onClick={() => setEditing(!editing)} className="rounded border px-3 py-2 disabled:opacity-50">{editing ? 'Cancel editing' : 'Edit expense'}</button>
          <button type="button" disabled={hasSettlements} onClick={() => setConfirming(true)} className="rounded border border-red-700 px-3 py-2 text-red-700 disabled:opacity-50">Delete expense</button>
        </div>
        {editing && <ExpenseForm group={group} expense={expense} onSaved={(saved) => { setExpense(saved); setEditing(false); setSuccess('Expense updated successfully'); }} />}
        {confirming && (
          <div className="mt-4 rounded border border-red-200 p-4">
            <p>Are you sure you want to delete this expense?</p>
            <button type="button" disabled={busy} onClick={handleDelete} className="mr-3 mt-2 text-red-700">Confirm deletion</button>
            <button type="button" disabled={busy} onClick={() => setConfirming(false)}>Cancel</button>
          </div>
        )}
      </section>
    </main>
  );
}

export default ExpenseDetails;
