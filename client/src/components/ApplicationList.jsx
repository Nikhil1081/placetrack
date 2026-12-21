import { CLOSED_STATUSES, STATUSES, formatDate, localToday } from '../utils/format.js';

export default function ApplicationList({ items, onStatusChange, onEdit, onDelete }) {
  const today = localToday();

  return (
    <ul className="list">
      {items.map((item) => {
        const overdue =
          item.nextDate && item.nextDate < today && !CLOSED_STATUSES.includes(item.status);
        return (
          <li key={item.id} className={`card item ${overdue ? 'item-overdue' : ''}`}>
            <div className="company-mark" aria-hidden="true">
              {item.company.trim().charAt(0).toUpperCase()}
            </div>
            <div className="info">
              <h3>{item.company}</h3>
              <p className="role-name">{item.role}</p>
              <div className="application-meta">
                {item.nextDate && (
                  <span className={`deadline ${overdue ? 'error' : ''}`}>
                    <span aria-hidden="true">◷</span>
                    {formatDate(item.nextDate)}
                    {overdue && ' · overdue'}
                  </span>
                )}
                {item.link && <a href={item.link} target="_blank" rel="noreferrer">View role ↗</a>}
              </div>
              {item.notes && <p className="muted notes">{item.notes}</p>}
            </div>
            <div className="item-actions">
              <label className={`status-control status-${item.status.toLowerCase()}`}>
                <span className="status-dot" aria-hidden="true" />
              <select
                aria-label={`Status of ${item.company}`}
                value={item.status}
                onChange={(event) => onStatusChange(item, event.target.value)}
              >
                {STATUSES.map((status) => <option key={status}>{status}</option>)}
              </select>
              </label>
              <button className="quiet-button" onClick={() => onEdit(item)}>Edit</button>
              <button className="quiet-button delete-button" onClick={() => onDelete(item)}>Delete</button>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
