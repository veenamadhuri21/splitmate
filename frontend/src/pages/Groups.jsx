import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { createGroup, getGroups } from '../services/groupService';

function Groups() {
  const navigate = useNavigate();
  const [groups, setGroups] = useState([]);
  const [form, setForm] = useState({ name: '', description: '' });
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [listError, setListError] = useState('');

  async function loadGroups() {
    setLoading(true);
    setListError('');
    try {
      setGroups(await getGroups());
    } catch (requestError) {
      setListError(requestError.response?.data?.message || 'Unable to load groups');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadGroups();
  }, []);

  function updateField(event) {
    setForm((current) => ({
      ...current,
      [event.target.name]: event.target.value
    }));
  }

  async function handleCreate(event) {
    event.preventDefault();
    setSubmitting(true);
    setError('');
    setSuccess('');

    try {
      const group = await createGroup(form);
      setForm({ name: '', description: '' });
      setSuccess('Group created successfully');
      navigate(`/groups/${group.id}`, { state: { notice: 'Group created successfully' } });
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Unable to create group');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="min-h-screen bg-slate-50 px-6 py-10">
      <div className="mx-auto max-w-5xl">
        <div className="flex items-center justify-between">
          <h1 className="text-3xl font-bold text-slate-900">My groups</h1>
          <Link to="/dashboard" className="font-semibold text-emerald-700">
            Dashboard
          </Link>
        </div>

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

        <section className="mt-6 rounded-xl border border-slate-200 bg-white p-6">
          <h2 className="text-xl font-bold">Create group</h2>
          <form className="mt-4 grid gap-4 sm:grid-cols-2" onSubmit={handleCreate}>
            <label className="block text-sm font-medium text-slate-700">
              Name
              <input
                name="name"
                value={form.name}
                onChange={updateField}
                required
                maxLength="100"
                className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2"
              />
            </label>
            <label className="block text-sm font-medium text-slate-700">
              Description
              <input
                name="description"
                value={form.description}
                onChange={updateField}
                maxLength="500"
                className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2"
              />
            </label>
            <button
              type="submit"
              disabled={submitting}
              className="h-fit self-end rounded-md bg-emerald-700 px-4 py-2 font-semibold text-white disabled:opacity-60"
            >
              {submitting ? 'Creating...' : 'Create group'}
            </button>
          </form>
        </section>

        <section className="mt-6">
          {loading ? (
            <p className="text-slate-600">Loading groups...</p>
          ) : listError ? (
            <p role="alert" className="text-red-700">{listError}</p>
          ) : groups.length === 0 ? (
            <p className="rounded-xl border border-dashed border-slate-300 p-6 text-center text-slate-600">
              You have not joined any groups.
            </p>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2">
              {groups.map((group) => (
                <Link
                  key={group.id}
                  to={`/groups/${group.id}`}
                  className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm"
                >
                  <h2 className="text-lg font-bold">{group.name}</h2>
                  <p className="mt-2 text-sm text-slate-600">
                    {group.description || 'No description'}
                  </p>
                  <p className="mt-3 text-xs text-slate-500">
                    {group.members.length} member{group.members.length === 1 ? '' : 's'}
                  </p>
                </Link>
              ))}
            </div>
          )}
        </section>
      </div>
    </main>
  );
}

export default Groups;
