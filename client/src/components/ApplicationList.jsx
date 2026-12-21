import { CLOSED_STATUSES, STATUSES, formatDate, localToday } from '../utils/format.js';

export default function ApplicationList({ items, onStatusChange, onEdit, onDelete }) {
  const today = localToday();

  return (
    <ul className="list">
      {items.map((item) => {
        const overdue =
          item.nextDate && item.nextDate < today && !CLOSED_STATUSES.includes(item.status);
        return (
          <li key={item.id} className="card item">
            <div className="info">
              <h3>{item.company}</h3>
              <p>{item.role}</p>
              {item.nextDate && (
                <p className={overdue ? 'error' : 'muted'}>
                  {formatDate(item.nextDate)}
                  {overdue && ' (overdue)'}
                </p>
              )}
              {item.notes && <p className="muted notes">{item.notes}</p>}
              {item.link && (
                <a href={item.link} target="_blank" rel="noreferrer">Job link</a>
              )}
            </div>
            <div className="actions">
              <select
                aria-label={`Status of ${item.company}`}
                value={item.status}
                onChange={(event) => onStatusChange(item, event.target.value)}
              >
                {STATUSES.map((status) => <option key={status}>{status}</option>)}
              </select>
              <button onClick={() => onEdit(item)}>Edit</button>
              <button className="danger" onClick={() => onDelete(item)}>Delete</button>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
