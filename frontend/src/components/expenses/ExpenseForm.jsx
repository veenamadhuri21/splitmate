import { useState } from 'react';
import { createExpense, previewExpense, updateExpense } from '../../services/expenseService';
import { decimalToUnits, formatUnits, userId } from '../../utils/expenseNumbers';

function ExpenseForm({ group, expense, onSaved }) {
  const [form, setForm] = useState(() => ({
    title: expense?.title || '',
    description: expense?.description || '',
    amount: expense ? formatUnits(expense.amountPaise) : '',
    paidBy: expense ? userId(expense.paidBy) : '',
    splitType: expense?.splitType || 'equal',
    expenseDate: expense ? expense.expenseDate.slice(0, 10) : '',
    participants: expense
      ? expense.participants.map((item) => userId(item.userId))
      : [],
    shares: expense
      ? Object.fromEntries(expense.participants.map((item) => [
          userId(item.userId),
          expense.splitType === 'percentage'
            ? formatUnits(item.percentageBasisPoints)
            : formatUnits(item.amountPaise)
        ]))
      : {}
  }));
  const [preview, setPreview] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  function change(field, value) {
    setForm((current) => ({ ...current, [field]: value }));
    setPreview(null);
  }

  function payload() {
    return {
      title: form.title,
      description: form.description,
      amountPaise: decimalToUnits(form.amount),
      paidBy: form.paidBy,
      splitType: form.splitType,
      expenseDate: form.expenseDate,
      participants: form.participants.map((id) => ({
        userId: id,
        ...(form.splitType === 'exact' ? { amountPaise: decimalToUnits(form.shares[id] || '') } : {}),
        ...(form.splitType === 'percentage' ? { percentageBasisPoints: decimalToUnits(form.shares[id] || '') } : {})
      }))
    };
  }

  async function handlePreview() {
    setError('');
    setPreview(null);
    setBusy(true);
    try {
      setPreview(await previewExpense(group.id, payload()));
    } catch (requestError) {
      setError(requestError.response?.data?.message || requestError.message || 'Unable to preview expense');
    } finally {
      setBusy(false);
    }
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError('');
    setBusy(true);
    try {
      const data = payload();
      const saved = expense
        ? await updateExpense(expense._id, data)
        : await createExpense(group.id, data);
      onSaved(saved);
    } catch (requestError) {
      setError(requestError.response?.data?.message || requestError.message || 'Unable to save expense');
    } finally {
      setBusy(false);
    }
  }

  const inputClass = 'mt-1 w-full rounded-md border border-slate-300 px-3 py-2';
  return (
    <form className="mt-4 space-y-4" onSubmit={handleSubmit}>
      {error && <p role="alert" className="rounded bg-red-50 p-3 text-red-700">{error}</p>}
      {expense && <p className="text-sm text-slate-600">Editing is currently unavailable until settlement history can be checked.</p>}
      <fieldset disabled={busy} className="space-y-4">
      <label className="block">Title
        <input className={inputClass} required maxLength="100" value={form.title} onChange={(e) => change('title', e.target.value)} />
      </label>
      <label className="block">Description
        <input className={inputClass} maxLength="500" value={form.description} onChange={(e) => change('description', e.target.value)} />
      </label>
      <label className="block">Amount (INR)
        <input className={inputClass} inputMode="decimal" required value={form.amount} onChange={(e) => change('amount', e.target.value)} />
      </label>
      <label className="block">Paid by
        <select className={inputClass} required value={form.paidBy} onChange={(e) => change('paidBy', e.target.value)}>
          <option value="">Select a member</option>
          {group.members.filter((member) => member.userId).map((member) => (
            <option key={userId(member.userId)} value={userId(member.userId)}>{member.userId.name}</option>
          ))}
        </select>
      </label>
      <label className="block">Date
        <input className={inputClass} type="date" required value={form.expenseDate} onChange={(e) => change('expenseDate', e.target.value)} />
      </label>
      <label className="block">Split method
        <select className={inputClass} value={form.splitType} onChange={(e) => change('splitType', e.target.value)}>
          <option value="equal">Equal</option>
          <option value="exact">Exact amounts</option>
          <option value="percentage">Percentages</option>
        </select>
      </label>
      <fieldset>
        <legend className="font-semibold">Participants</legend>
        {group.members.filter((member) => member.userId).map((member) => {
          const id = userId(member.userId);
          const selected = form.participants.includes(id);
          return (
            <div key={id} className="mt-2 flex flex-wrap items-center gap-3">
              <label>
                <input type="checkbox" checked={selected} onChange={() => change('participants', selected ? form.participants.filter((value) => value !== id) : [...form.participants, id])} />{' '}
                {member.userId.name}
              </label>
              {selected && form.splitType !== 'equal' && (
                <label className="text-sm">
                  {form.splitType === 'exact' ? 'Share (INR)' : 'Share (%)'}
                  <input aria-label={`${member.userId.name} ${form.splitType === 'exact' ? 'share in INR' : 'percentage'}`} inputMode="decimal" className="ml-2 w-28 rounded-md border border-slate-300 px-2 py-1" value={form.shares[id] || ''} onChange={(e) => change('shares', { ...form.shares, [id]: e.target.value })} />
                </label>
              )}
            </div>
          );
        })}
      </fieldset>
      <div className="flex flex-wrap gap-3">
        <button type="button" disabled={busy} onClick={handlePreview} className="rounded-md border border-emerald-700 px-4 py-2 text-emerald-700 disabled:opacity-60">Preview split</button>
        <button type="submit" disabled={busy} className="rounded-md bg-emerald-700 px-4 py-2 font-semibold text-white disabled:opacity-60">{busy ? 'Working...' : expense ? 'Save changes' : 'Add expense'}</button>
      </div>
      </fieldset>
      {preview && (
        <div role="status">
          <h3 className="font-semibold">Backend-calculated preview</h3>
          <ul>{preview.map((allocation) => (
            <li key={allocation.userId}>
              {group.members.find((member) => userId(member.userId) === allocation.userId)?.userId.name}: INR {formatUnits(allocation.amountPaise)}
            </li>
          ))}</ul>
        </div>
      )}
    </form>
  );
}

export default ExpenseForm;
