import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import ExpenseHistory from '../components/expenses/ExpenseHistory';
import GroupBalances from '../components/groups/GroupBalances';
import SettlementPanel from '../components/settlements/SettlementPanel';
import {
  addGroupMember,
  getGroup,
  updateGroup
} from '../services/groupService';

function GroupDetails() {
  const { groupId } = useParams();
  const { user } = useAuth();
  const [group, setGroup] = useState(null);
  const [editForm, setEditForm] = useState({ name: '', description: '' });
  const [memberEmail, setMemberEmail] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [balanceRevision, setBalanceRevision] = useState(0);

  async function loadGroup() {
    setLoading(true);
    setError('');
    try {
      const loaded = await getGroup(groupId);
      setGroup(loaded);
      setEditForm({ name: loaded.name, description: loaded.description });
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Unable to load group');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadGroup();
  }, [groupId]);

  const ownerId =
    group?.members.find((member) => member.role === 'owner')?.userId?.id ||
    group?.members.find((member) => member.role === 'owner')?.userId?._id ||
    group?.owner?.id ||
    group?.owner?._id;
  const isOwner = Boolean(ownerId && String(ownerId) === String(user?.id));

  async function handleUpdate(event) {
    event.preventDefault();
    setError('');
    setSuccess('');
    try {
      const updated = await updateGroup(groupId, editForm);
      setGroup(updated);
      setSuccess('Group updated successfully');
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Unable to update group');
    }
  }

  async function handleAddMember(event) {
    event.preventDefault();
    setError('');
    setSuccess('');
    try {
      const updated = await addGroupMember(groupId, memberEmail);
      setGroup(updated);
      setMemberEmail('');
      setBalanceRevision((current) => current + 1);
      setSuccess('Member added successfully');
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Unable to add member');
    }
  }

  if (loading) {
    return (
      <main className="min-h-screen bg-slate-50 px-6 py-10 text-slate-600">
        Loading group...
      </main>
    );
  }

  if (error && !group) {
    return (
      <main className="min-h-screen bg-slate-50 px-6 py-10">
        <p role="alert" className="rounded-md bg-red-50 p-4 text-red-700">
          {error}
        </p>
        <Link to="/groups" className="mt-4 inline-block text-emerald-700">
          Back to groups
        </Link>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-slate-50 px-6 py-10">
      <div className="mx-auto max-w-5xl">
        <Link to="/groups" className="font-semibold text-emerald-700">
          Back to groups
        </Link>
        {error && (
          <p role="alert" className="mt-5 rounded-md bg-red-50 px-4 py-3 text-red-700">
            {error}
          </p>
        )}
        {success && (
          <p role="status" className="mt-5 rounded-md bg-emerald-50 px-4 py-3 text-emerald-700">
            {success}
          </p>
        )}

        <h1 className="mt-5 text-3xl font-bold text-slate-900">{group.name}</h1>
        <p className="mt-2 text-slate-600">{group.description || 'No description'}</p>

        {isOwner && (
          <section className="mt-6 rounded-xl border border-slate-200 bg-white p-6">
            <h2 className="text-xl font-bold">Update group</h2>
            <form className="mt-4 grid gap-4" onSubmit={handleUpdate}>
              <label className="text-sm font-medium text-slate-700">
                Name
                <input
                  value={editForm.name}
                  onChange={(event) =>
                    setEditForm((current) => ({ ...current, name: event.target.value }))
                  }
                  required
                  maxLength="100"
                  className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2"
                />
              </label>
              <label className="text-sm font-medium text-slate-700">
                Description
                <input
                  value={editForm.description}
                  onChange={(event) =>
                    setEditForm((current) => ({
                      ...current,
                      description: event.target.value
                    }))
                  }
                  maxLength="500"
                  className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2"
                />
              </label>
              <button
                type="submit"
                className="w-fit rounded-md bg-emerald-700 px-4 py-2 font-semibold text-white"
              >
                Save changes
              </button>
            </form>
          </section>
        )}

        {isOwner && (
          <section className="mt-6 rounded-xl border border-slate-200 bg-white p-6">
            <h2 className="text-xl font-bold">Add member</h2>
            <form className="mt-4 flex flex-col gap-3 sm:flex-row" onSubmit={handleAddMember}>
              <input
                type="email"
                value={memberEmail}
                onChange={(event) => setMemberEmail(event.target.value)}
                required
                placeholder="Registered user's email"
                className="flex-1 rounded-md border border-slate-300 px-3 py-2"
              />
              <button
                type="submit"
                className="rounded-md bg-emerald-700 px-4 py-2 font-semibold text-white"
              >
                Add member
              </button>
            </form>
          </section>
        )}

        <section className="mt-6 rounded-xl border border-slate-200 bg-white p-6">
          <h2 className="text-xl font-bold">Members</h2>
          <ul className="mt-4 divide-y divide-slate-100">
            {group.members.map((member) => (
              <li
                key={member.userId.id || member.userId._id}
                className="flex items-center justify-between py-3"
              >
                <div>
                  <p className="font-medium">{member.userId.name}</p>
                  <p className="text-sm text-slate-500">{member.userId.email}</p>
                </div>
                <span className="text-sm capitalize text-slate-600">{member.role}</span>
              </li>
            ))}
          </ul>
        </section>
        <ExpenseHistory group={group} onExpenseSaved={() => setBalanceRevision((current) => current + 1)} />
        <GroupBalances groupId={group.id} revision={balanceRevision} />
        <SettlementPanel key={`${user.id}-${group.id}`} group={group} currentUserId={user.id} revision={balanceRevision} onRecorded={() => setBalanceRevision((current) => current + 1)} />
      </div>
    </main>
  );
}

export default GroupDetails;
