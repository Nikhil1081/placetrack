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
      <header className="topbar">
        <div className="brand">
          <span className="brand-mark" aria-hidden="true">P</span>
          <span>placetrack</span>
        </div>
        <div className="topbar-caption"><span className="live-dot" /> Placement season, in focus</div>
        <div className="topbar-actions">
          <div className="user-chip">
            <span className="user-avatar" aria-hidden="true">{user.name.trim().charAt(0).toUpperCase()}</span>
            <span className="user-name">{user.name}</span>
          </div>
          <button className="sign-out" onClick={logout}>Sign out <span aria-hidden="true">↗</span></button>
        </div>
      </header>

      <main className="dashboard-shell">
        <section className="welcome-row">
          <div>
            <p className="eyebrow">YOUR PLACEMENT HQ</p>
            <h1>Keep your momentum, {user.name.trim().split(/\s+/)[0]}.</h1>
            <p className="welcome-copy">A clearer view of every application and what comes next.</p>
          </div>
          <button className="primary add-button" onClick={() => setEditing({})}>
            <span aria-hidden="true">＋</span> Add application
          </button>
        </section>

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

        <section className="workspace" aria-labelledby="applications-heading">
          <div className="section-heading">
            <div>
              <p className="eyebrow">THE PIPELINE</p>
              <h2 id="applications-heading">Applications</h2>
            </div>
            {data && <span className="results-count">{data.list.total} {data.list.total === 1 ? 'role' : 'roles'}</span>}
          </div>

          <div className="toolbar">
            <label className="search-box">
              <span aria-hidden="true">⌕</span>
              <input
                type="search"
                aria-label="Search company or role"
                placeholder="Search companies or roles"
                value={filters.search}
                maxLength={100}
                onChange={(event) => setFilter({ search: event.target.value })}
              />
            </label>
            <label className="sort-box">
              <span className="sort-label">Sort</span>
              <select
                aria-label="Sort by"
                value={filters.sort}
                onChange={(event) => setFilter({ sort: event.target.value })}
              >
                <option value="recent">Recently updated</option>
                <option value="date">Nearest date</option>
                <option value="company">Company A–Z</option>
              </select>
            </label>
          </div>

          {!data && !error && <p className="loading-state"><span className="loading-dot" /> Loading your pipeline…</p>}
          {data?.list.items.length === 0 && (
            <div className="empty-state">
              <span className="empty-mark" aria-hidden="true">↗</span>
              <h3>{filters.search || filters.status ? 'No matches this time.' : 'Your next opportunity starts here.'}</h3>
              <p className="muted">
                {filters.search || filters.status
                  ? 'Try another search or clear your filters.'
                  : 'Add your first application and keep every next step in view.'}
              </p>
              {filters.search || filters.status ? (
                <button className="link" onClick={() => setFilter({ search: '', status: '' })}>Clear filters</button>
              ) : (
                <button className="primary" onClick={() => setEditing({})}>Add your first application</button>
              )}
            </div>
          )}
          {data?.list.items.length > 0 && (
            <ApplicationList
              items={data.list.items}
              onStatusChange={changeStatus}
              onEdit={setEditing}
              onDelete={remove}
            />
          )}

          {data && data.list.pages > 1 && (
            <nav className="pager" aria-label="Application pages">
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
        </section>
      </main>

      {editing && (
        <ApplicationForm application={editing} onSave={save} onClose={() => setEditing(null)} />
      )}
    </>
  );
}
