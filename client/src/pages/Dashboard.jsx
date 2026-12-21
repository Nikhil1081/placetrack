import { useEffect, useState } from 'react';
import { request } from '../api/client.js';
import ApplicationForm from '../components/ApplicationForm.jsx';
import ApplicationList from '../components/ApplicationList.jsx';
import Stats from '../components/Stats.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useApplications } from '../utils/useApplications.js';

export default function Dashboard() {
  const { user, logout } = useAuth();
  const [filters, setFilters] = useState({ search: '', status: '', sort: 'recent', page: 1 });
  const [editing, setEditing] = useState(null); // null = form closed
  const { data, error, setError, reload } = useApplications(filters);

  // Any filter change goes back to page 1.
  const setFilter = (changes) => setFilters((current) => ({ ...current, page: 1, ...changes }));

  // Deleting the last item on the last page would otherwise leave an empty page.
  useEffect(() => {
    if (data && data.list.page > data.list.pages) {
      setFilters((current) => ({ ...current, page: data.list.pages }));
    }
  }, [data]);

  async function run(action) {
    try {
      await action();
      reload();
    } catch (err) {
      setError(err.message);
    }
  }

  // Errors here are thrown back to the form so it can show them next to each field.
  async function save(form) {
    const path = editing.id ? `/applications/${editing.id}` : '/applications';
    await request(path, { method: editing.id ? 'PATCH' : 'POST', body: form });
    setEditing(null);
    reload();
  }

  const changeStatus = (item, status) =>
    run(() => request(`/applications/${item.id}`, { method: 'PATCH', body: { status } }));

  const remove = (item) => {
    if (!window.confirm(`Delete the ${item.role} application at ${item.company}?`)) return;
    run(() => request(`/applications/${item.id}`, { method: 'DELETE' }));
  };

  return (
    <>
      <header>
        <h1>PlaceTrack</h1>
        <div className="actions">
          <span className="muted">{user.name}</span>
          <button onClick={logout}>Sign out</button>
        </div>
      </header>

      <main>
        {error && (
          <p className="alert" role="alert">
            {error} <button className="link" onClick={reload}>Retry</button>
          </p>
        )}
        {data && (
          <Stats
            stats={data.stats}
            activeStatus={filters.status}
            onSelect={(status) => setFilter({ status })}
          />
        )}

        <div className="toolbar">
          <input
            type="search"
            aria-label="Search company or role"
            placeholder="Search company or role"
            value={filters.search}
            maxLength={100}
            onChange={(event) => setFilter({ search: event.target.value })}
          />
          <select
            aria-label="Sort by"
            value={filters.sort}
            onChange={(event) => setFilter({ sort: event.target.value })}
          >
            <option value="recent">Recently updated</option>
            <option value="date">Nearest date</option>
            <option value="company">Company A–Z</option>
          </select>
          <button className="primary" onClick={() => setEditing({})}>Add application</button>
        </div>

        {!data && !error && <p className="center muted">Loading…</p>}
        {data?.list.items.length === 0 && (
          <p className="card center muted">
            {filters.search || filters.status
              ? 'No applications match these filters.'
              : 'No applications yet. Add your first one.'}
          </p>
        )}
        {data && (
          <ApplicationList
            items={data.list.items}
            onStatusChange={changeStatus}
            onEdit={setEditing}
            onDelete={remove}
          />
        )}

        {data && data.list.pages > 1 && (
          <nav className="pager">
            <button
              disabled={filters.page <= 1}
              onClick={() => setFilters({ ...filters, page: filters.page - 1 })}
            >
              Previous
            </button>
            <span>Page {data.list.page} of {data.list.pages}</span>
            <button
              disabled={filters.page >= data.list.pages}
              onClick={() => setFilters({ ...filters, page: filters.page + 1 })}
            >
              Next
            </button>
          </nav>
        )}
      </main>

      {editing && (
        <ApplicationForm application={editing} onSave={save} onClose={() => setEditing(null)} />
      )}
    </>
  );
}
