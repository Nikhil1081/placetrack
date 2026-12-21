import { useState } from 'react';
import Field from '../components/Field.jsx';
import { useAuth } from '../context/AuthContext.jsx';

export default function AuthPage() {
  const { authenticate } = useAuth();
  const [mode, setMode] = useState('login');
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const registering = mode === 'register';

  const change = (event) => setForm({ ...form, [event.target.name]: event.target.value });

  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const { name, ...credentials } = form;
      await authenticate(mode, registering ? { name, ...credentials } : credentials);
    } catch (err) {
      setError(err);
      setBusy(false);
    }
  }

  return (
    <main className="auth">
      <form className="card" onSubmit={submit} noValidate>
        <h1>PlaceTrack</h1>
        <p className="muted">Never miss a placement deadline.</p>
        {error && <p className="alert" role="alert">{error.message}</p>}
        {registering && (
          <Field label="Name" error={error?.fields?.name}>
            <input name="name" value={form.name} onChange={change} autoComplete="name" />
          </Field>
        )}
        <Field label="Email" error={error?.fields?.email}>
          <input name="email" type="email" value={form.email} onChange={change} autoComplete="email" />
        </Field>
        <Field label="Password" error={error?.fields?.password}>
          <input
            name="password"
            type="password"
            value={form.password}
            onChange={change}
            autoComplete={registering ? 'new-password' : 'current-password'}
          />
        </Field>
        <button className="primary" disabled={busy}>
          {busy ? 'Please wait…' : registering ? 'Create account' : 'Sign in'}
        </button>
        <button
          type="button"
          className="link"
          onClick={() => {
            setMode(registering ? 'login' : 'register');
            setError(null);
          }}
        >
          {registering ? 'I already have an account' : 'Create a new account'}
        </button>
      </form>
    </main>
  );
}
