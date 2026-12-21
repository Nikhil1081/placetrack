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
    <main className="auth-page">
      <section className="auth-story" aria-label="About PlaceTrack">
        <div className="brand brand-light">
        <span className="brand-mark" aria-hidden="true">P</span>
        <span>placetrack</span>
        </div>
        <div className="story-copy">
        <p className="eyebrow">YOUR CAREER, IN MOTION</p>
        <h2>Make every opportunity <em>count.</em></h2>
        <p className="story-description">
          One calm place for the follow-ups, interviews and little wins that move you forward.
        </p>
        <div className="story-note">
          <span className="story-note-mark" aria-hidden="true">↗</span>
          <span>From first application to the offer you have been working for.</span>
        </div>
        </div>
        <p className="story-footer"><span /> Built for your next chapter</p>
        <div className="story-orbit story-orbit-one" aria-hidden="true" />
        <div className="story-orbit story-orbit-two" aria-hidden="true" />
      </section>

      <section className="auth-panel" aria-label={registering ? 'Create your account' : 'Sign in'}>
        <form className="auth-card" onSubmit={submit} noValidate>
        <p className="eyebrow">{registering ? 'START YOUR JOURNEY' : 'WELCOME BACK'}</p>
        <h1>{registering ? 'A fresh start, all in one place.' : 'Your next move starts here.'}</h1>
        <p className="auth-intro">
          {registering
            ? 'Create an account and bring your opportunities into focus.'
            : 'Sign in to pick up right where your career plans left off.'}
        </p>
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
          <p className="auth-switch">
        {registering ? 'Already have an account?' : 'New to PlaceTrack?'}
        <button
          type="button"
          className="link"
          onClick={() => {
            setMode(registering ? 'login' : 'register');
            setError(null);
          }}
        >
          {registering ? 'Sign in' : 'Create an account'}
        </button>
          </p>
          <p className="auth-security"><span aria-hidden="true">●</span> Your application data stays private to you.</p>
        </form>
        <p className="auth-legal">A little structure goes a long way.</p>
      </section>
    </main>
  );
}
