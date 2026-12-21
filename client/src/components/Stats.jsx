import { STATUSES, formatDate } from '../utils/format.js';

export default function Stats({ stats, activeStatus, onSelect }) {
  const tiles = [['All', '', stats.total], ...STATUSES.map((s) => [s, s, stats.byStatus[s]])];

  return (
    <section>
      <div className="tiles">
        {tiles.map(([label, value, count]) => (
          <button
            key={label}
            className={`tile ${activeStatus === value ? 'active' : ''}`}
            aria-pressed={activeStatus === value}
            onClick={() => onSelect(value)}
          >
            <strong>{count}</strong>
            <span>{label}</span>
          </button>
        ))}
      </div>
      {(stats.upcoming.length > 0 || stats.overdue > 0) && (
        <div className="card reminders">
          <h2>Next 7 days</h2>
          {stats.overdue > 0 && (
            <p className="error">
              {stats.overdue} open {stats.overdue === 1 ? 'application has' : 'applications have'} a
              date in the past.
            </p>
          )}
          {stats.upcoming.length === 0 && <p className="muted">Nothing due.</p>}
          <ul>
            {stats.upcoming.map((item) => (
              <li key={item.id}>
                <strong>{formatDate(item.nextDate)}</strong> · {item.company} · {item.role}
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
