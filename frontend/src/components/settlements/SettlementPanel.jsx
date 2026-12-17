import { useEffect, useRef, useState } from 'react';
import { listSettlements, recordSettlement } from '../../services/settlementService';
import { decimalToUnits, formatUnits, userId } from '../../utils/expenseNumbers';

const emptyForm = { fromUser: '', toUser: '', amount: '', settlementDate: '', note: '' };

function SettlementPanel({ group, currentUserId, revision, onRecorded }) {
  const storageKey = `splitmate:settlement:${currentUserId}:${group.id}`;
  const [savedAttempt] = useState(() => {
    try {
      const saved = sessionStorage.getItem(storageKey);
      return saved ? JSON.parse(saved) : null;
    } catch {
      return { storageError: true };
    }
  });
  const [form, setForm] = useState(savedAttempt?.form || emptyForm);
  const [pending, setPending] = useState(savedAttempt?.payload || null);
  const [settlements, setSettlements] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const inFlight = useRef(false);
  const [historyError, setHistoryError] = useState('');
  const [error, setError] = useState(savedAttempt?.storageError ? 'Cannot access pending settlement storage. Enable session storage before recording settlements.' : '');
  const [success, setSuccess] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    setHistoryError('');
    listSettlements(group.id).then((data) => {
      if (active) setSettlements(data);
    }).catch((requestError) => {
      if (active) setHistoryError(requestError.response?.data?.message || 'Unable to load settlement history');
    }).finally(() => {
      if (active) setLoading(false);
    });
    return () => { active = false; };
  }, [group.id, revision]);

  function change(field, value) {
    setForm((current) => ({ ...current, [field]: value }));
  }

  async function submit(event) {
    event.preventDefault();
    if (inFlight.current) return;
    inFlight.current = true;
    setError('');
    setSuccess('');
    setBusy(true);
    try {
      let payload = pending;
      if (!payload) {
        if (savedAttempt?.storageError) throw new Error('Cannot safely store the settlement retry key');
        if (!globalThis.crypto?.randomUUID) throw new Error('A secure browser is required to generate a settlement key');
        payload = {
          fromUser: form.fromUser,
          toUser: form.toUser,
          amountPaise: decimalToUnits(form.amount),
          settlementDate: form.settlementDate,
          note: form.note,
          idempotencyKey: globalThis.crypto.randomUUID()
        };
        sessionStorage.setItem(storageKey, JSON.stringify({ payload, form }));
        setPending(payload);
      }
      await recordSettlement(group.id, payload);
      sessionStorage.removeItem(storageKey);
      setPending(null);
      setForm(emptyForm);
      setSuccess('Settlement recorded. This represents a payment made outside SplitMate.');
      onRecorded();
    } catch (requestError) {
      setError(requestError.response?.data?.message || requestError.message || 'Unable to record settlement');
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  }

  const inputClass = 'mt-1 w-full rounded-md border border-slate-300 px-3 py-2';
  return (
    <section id="settlements" className="mt-6 rounded-xl border border-slate-200 bg-white p-6">
      <h2 className="text-xl font-bold">Settle up</h2>
      <p className="mt-2 text-sm text-slate-600">Record a payment made outside SplitMate. No payment is processed here.</p>
      {error && <p role="alert" className="mt-3 text-red-700">{error}</p>}
      {success && <p role="status" className="mt-3 text-emerald-700">{success}</p>}
      {pending && <p className="mt-3 text-sm text-slate-600">Retry uses the same submission key. Before starting a different attempt, check history: a failed response may still have been recorded.</p>}
      <form className="mt-4 space-y-4" onSubmit={submit}>
        <fieldset disabled={busy || Boolean(pending)} className="space-y-4">
          <label className="block">From
            <select className={inputClass} required value={form.fromUser} onChange={(event) => change('fromUser', event.target.value)}>
              <option value="">Select payer</option>
              {group.members.filter((member) => member.userId).map((member) => (
                <option key={userId(member.userId)} value={userId(member.userId)}>{member.userId.name}</option>
              ))}
            </select>
          </label>
          <label className="block">To
            <select className={inputClass} required value={form.toUser} onChange={(event) => change('toUser', event.target.value)}>
              <option value="">Select receiver</option>
              {group.members.filter((member) => member.userId).map((member) => (
                <option key={userId(member.userId)} value={userId(member.userId)}>{member.userId.name}</option>
              ))}
            </select>
          </label>
          <label className="block">Amount (INR)
            <input className={inputClass} inputMode="decimal" required value={form.amount} onChange={(event) => change('amount', event.target.value)} />
          </label>
          <label className="block">Date
            <input className={inputClass} type="date" required value={form.settlementDate} onChange={(event) => change('settlementDate', event.target.value)} />
          </label>
          <label className="block">Note
            <input className={inputClass} maxLength="500" value={form.note} onChange={(event) => change('note', event.target.value)} />
          </label>
        </fieldset>
        <div className="flex flex-wrap gap-3">
          <button type="submit" disabled={busy} className="rounded-md bg-emerald-700 px-4 py-2 font-semibold text-white disabled:opacity-60">
            {busy ? 'Recording...' : pending ? 'Retry submission' : 'Record settlement'}
          </button>
          {pending && <button type="button" disabled={busy} onClick={() => {
            try {
              sessionStorage.removeItem(storageKey);
              setPending(null);
              setError('');
            } catch {
              setError('Cannot clear the pending settlement from session storage');
            }
          }} className="rounded-md border px-4 py-2">Start a different attempt</button>}
        </div>
      </form>
      <h3 className="mt-6 font-semibold">Recorded settlement history</h3>
      {loading ? <p>Loading settlements...</p> : historyError ? <p role="alert" className="text-red-700">{historyError}</p> : settlements.length === 0 ? <p>No recorded settlements.</p> : (
        <ul className="mt-3 divide-y divide-slate-100">
          {settlements.map((settlement) => (
            <li key={settlement._id} className="py-3">
              {settlement.fromUser?.name || 'Unknown user'} to {settlement.toUser?.name || 'Unknown user'}: INR {formatUnits(settlement.amountPaise)} on {settlement.settlementDate.slice(0, 10)}
              {settlement.note && <p className="text-sm text-slate-600">{settlement.note}</p>}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export default SettlementPanel;
