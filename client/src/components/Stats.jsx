import { STATUSES, formatDate } from '../utils/format.js';

export default function Stats({ stats, activeStatus, onSelect }) {
  const tiles = [['All', '', stats.total], ...STATUSES.map((s) => [s, s, stats.byStatus[s]])];

  return (
    <section>
      <div className="tiles" role="group" aria-label="Application status filters">
        {tiles.map(([label, value, count]) => (
          <button
            key={label}
            className={`tile ${activeStatus === value ? 'active' : ''} ${value ? `tile-${value.toLowerCase()}` : 'tile-all'}`}
            aria-pressed={activeStatus === value}
            onClick={() => onSelect(value)}
          >
            <span className="tile-label">{label}</span>
            <strong>{count}</strong>
            <span className="tile-indicator" aria-hidden="true" />
          </button>
        ))}
      </div>
      {(stats.upcoming.length > 0 || stats.overdue > 0) && (
        <div className="card reminders">
          <div className="reminder-heading">
            <span className="reminder-mark" aria-hidden="true">↗</span>
            <div>
              <p className="eyebrow">STAY A STEP AHEAD</p>
              <h2>Coming up next</h2>
            </div>
          </div>
          {stats.overdue > 0 && (
            <p className="overdue-note">
              {stats.overdue} open {stats.overdue === 1 ? 'application has' : 'applications have'} a
              date in the past.
            </p>
          )}
          {stats.upcoming.length === 0 && <p className="muted">Nothing due in the next 7 days.</p>}
          <ul className="reminder-list">
            {stats.upcoming.map((item) => (
              <li key={item.id}>
                <span className="reminder-date">{formatDate(item.nextDate)}</span>
                <span><strong>{item.company}</strong><small>{item.role}</small></span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
