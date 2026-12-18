import { useEffect, useId, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import ExpenseForm from '../components/expenses/ExpenseForm';
import ErrorDialog from '../components/ErrorDialog';
import { deleteExpense, getExpense } from '../services/expenseService';
import { getGroup } from '../services/groupService';
import { listSettlements } from '../services/settlementService';
import { formatUnits, userId } from '../utils/expenseNumbers';
import { useAuth } from '../context/AuthContext';

function DeleteConfirmation({ busy, onConfirm, onCancel }) {
  const dialogRef = useRef(null);
  const titleId = useId();
  const descriptionId = useId();

  useEffect(() => {
    const dialog = dialogRef.current;
    dialog.showModal();
    return () => dialog.close();
  }, []);

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      aria-describedby={descriptionId}
      onCancel={(event) => {
        event.preventDefault();
        if (!busy) onCancel();
      }}
      className="m-auto w-[calc(100%_-_2rem)] max-w-md rounded-xl bg-white p-6 shadow-xl backdrop:bg-slate-900/50"
    >
      <h2 id={titleId} className="text-xl font-bold">Delete expense?</h2>
      <p id={descriptionId} className="mt-3">Are you sure you want to delete this expense? This action will update the group's balances.</p>
      <div className="mt-5 flex flex-wrap gap-3">
        <button type="button" disabled={busy} onClick={onCancel} autoFocus className="rounded border px-3 py-2">Cancel</button>
        <button type="button" disabled={busy} onClick={onConfirm} className="rounded bg-red-700 px-3 py-2 text-white disabled:opacity-50">{busy ? 'Deleting...' : 'Confirm deletion'}</button>
      </div>
    </dialog>
  );
}

function ExpenseDetails() {
  const { expenseId } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const [expense, setExpense] = useState(null);
  const [group, setGroup] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [editing, setEditing] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [hasSettlements, setHasSettlements] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    setExpense(null);
    setGroup(null);
    setEditing(false);
    setConfirming(false);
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
      setConfirming(false);
      setError(requestError.response?.data?.message || 'Unable to delete expense');
      if (requestError.response?.status === 409) setHasSettlements(true);
    } finally {
      setBusy(false);
    }
  }

  if (loading) return <main className="p-6">Loading expense...</main>;
  if (!expense || !group) return <main className="p-6"><ErrorDialog message={error} /><Link to="/groups">Back to groups</Link></main>;
  const isCreator = Boolean(user?.id && userId(expense.createdBy) === user.id);
  return (
    <main className="min-h-screen bg-slate-50 p-6">
      <section className="mx-auto max-w-3xl rounded-xl bg-white p-6">
        <Link className="text-emerald-700" to={`/groups/${group.id}`}>Back to group</Link>
        <h1 className="mt-4 text-3xl font-bold">{expense.title}</h1>
        <ErrorDialog message={error} />
        <p className="mt-2">{expense.description || 'No description'}</p>
        <p>INR {formatUnits(expense.amountPaise)} · {expense.expenseDate.slice(0, 10)}</p>
        <p>Paid by {expense.paidBy?.name || 'Unknown user'} · {expense.splitType} split</p>
        <h2 className="mt-4 font-semibold">Shares</h2>
        <ul>{expense.participants.map((item) => (
          <li key={userId(item.userId)}>{item.userId?.name || 'Unknown user'}: INR {formatUnits(item.amountPaise)}{expense.splitType === 'percentage' ? ` (${formatUnits(item.percentageBasisPoints)}%)` : ''}</li>
        ))}</ul>
        <p className="mt-4 text-sm text-slate-600">{hasSettlements ? 'A settlement has been recorded, so this expense cannot be edited or deleted.' : 'Expenses cannot be edited or deleted after a settlement has been recorded.'}</p>
        {!isCreator && <p className="mt-3 text-sm text-slate-600">Only the expense creator can edit or delete this expense.</p>}
        {isCreator && (
          <div className="mt-4 flex flex-wrap gap-3">
            <button type="button" disabled={hasSettlements || busy} onClick={() => setEditing(!editing)} className="rounded border px-3 py-2 disabled:opacity-50">{editing ? 'Cancel editing' : 'Edit expense'}</button>
            <button type="button" disabled={hasSettlements || busy} onClick={() => setConfirming(true)} className="rounded border border-red-700 px-3 py-2 text-red-700 disabled:opacity-50">Delete expense</button>
          </div>
        )}
        {isCreator && editing && !hasSettlements && <ExpenseForm group={group} expense={expense} onSaved={() => {
          navigate(`/groups/${group.id}`, { replace: true, state: { notice: 'Expense updated successfully' } });
        }} />}
        {isCreator && confirming && !hasSettlements && <DeleteConfirmation busy={busy} onConfirm={handleDelete} onCancel={() => setConfirming(false)} />}
      </section>
    </main>
  );
}

export default ExpenseDetails;
