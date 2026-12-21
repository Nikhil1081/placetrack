import { useEffect, useRef, useState } from 'react';
import { STATUSES } from '../utils/format.js';
import Field from './Field.jsx';

const EMPTY = { company: '', role: '', status: 'Saved', nextDate: '', link: '', notes: '' };

/** Modal used both to add (application = {}) and to edit an application. */
export default function ApplicationForm({ application, onSave, onClose }) {
  const dialog = useRef(null);
  const [form, setForm] = useState(() =>
    Object.fromEntries(Object.keys(EMPTY).map((key) => [key, application[key] ?? EMPTY[key]])),
  );
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const element = dialog.current;
    if (!element.open) element.showModal();
  }, []);

  const bind = (name) => ({
    name,
    value: form[name],
    onChange: (event) => setForm({ ...form, [name]: event.target.value }),
  });

  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await onSave(form);
    } catch (err) {
      setError(err);
      setBusy(false);
    }
  }

  return (
    <dialog ref={dialog} className="application-dialog" onClose={onClose} aria-labelledby="application-form-title">
      <form className="dialog-form" onSubmit={submit} noValidate>
        <div className="dialog-heading">
          <div>
            <p className="eyebrow">{application.id ? 'UPDATE YOUR PIPELINE' : 'NEW OPPORTUNITY'}</p>
            <h2 id="application-form-title">{application.id ? 'Edit application' : 'Add application'}</h2>
            <p className="muted">Keep the important details and next step together.</p>
          </div>
          <button className="close-button" type="button" aria-label="Close dialog" onClick={onClose}>×</button>
        </div>
        {error && <p className="alert" role="alert">{error.message}</p>}
        <Field label="Company" error={error?.fields?.company}>
          <input {...bind('company')} />
        </Field>
        <Field label="Role" error={error?.fields?.role}>
          <input {...bind('role')} />
        </Field>
        <div className="row">
          <Field label="Status" error={error?.fields?.status}>
            <select {...bind('status')}>
              {STATUSES.map((status) => <option key={status}>{status}</option>)}
            </select>
          </Field>
          <Field label="Next deadline or event" error={error?.fields?.nextDate}>
            <input type="date" {...bind('nextDate')} />
          </Field>
        </div>
        <Field label="Job link" error={error?.fields?.link}>
          <input type="url" placeholder="https://" {...bind('link')} />
        </Field>
        <Field label="Notes" error={error?.fields?.notes}>
          <textarea rows="3" {...bind('notes')} />
        </Field>
        <div className="actions">
          <button type="button" onClick={onClose}>Cancel</button>
          <button className="primary" disabled={busy}>{busy ? 'Saving…' : 'Save'}</button>
        </div>
      </form>
    </dialog>
  );
}
