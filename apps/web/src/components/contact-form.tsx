'use client';

import { useState } from 'react';
import { CheckCircle2, Send } from 'lucide-react';
import { browserApi } from '@/lib/api';

const SUBJECTS = ['Order question', 'Product question', 'Business purchasing', 'Returns or delivery', 'Something else'];

export function ContactForm() {
  const [form, setForm] = useState({ name: '', email: '', subject: SUBJECTS[0], message: '' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await browserApi.http.request('/contact', { method: 'POST', body: form });
      setDone(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not send your message.');
    } finally {
      setBusy(false);
    }
  }

  if (done) {
    return (
      <div className="panel p-8 text-center">
        <span className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-success-soft text-success">
          <CheckCircle2 className="h-7 w-7" aria-hidden />
        </span>
        <h2 className="display mt-5 text-2xl text-ink">Message received</h2>
        <p className="mx-auto mt-2 max-w-sm text-sm text-muted">
          Thanks for reaching out. Our support team will reply to the email address you provided.
        </p>
        <button
          type="button"
          className="btn btn-outline btn-sm mt-5"
          onClick={() => {
            setForm({ name: '', email: '', subject: SUBJECTS[0], message: '' });
            setDone(false);
          }}
        >
          Send another message
        </button>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="card grid gap-4 p-6">
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="c-name" className="label">
            Your name
          </label>
          <input id="c-name" required minLength={2} className="input" value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} />
        </div>
        <div>
          <label htmlFor="c-email" className="label">
            Email
          </label>
          <input id="c-email" type="email" required className="input" value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} />
        </div>
      </div>
      <div>
        <label htmlFor="c-subject" className="label">
          What is it about?
        </label>
        <select id="c-subject" className="input" value={form.subject} onChange={(event) => setForm({ ...form, subject: event.target.value })}>
          {SUBJECTS.map((subject) => (
            <option key={subject} value={subject}>
              {subject}
            </option>
          ))}
        </select>
      </div>
      <div>
        <label htmlFor="c-message" className="label">
          Message
        </label>
        <textarea
          id="c-message"
          required
          minLength={10}
          maxLength={2000}
          className="input textarea"
          placeholder="Include your order number if your question is about an order."
          value={form.message}
          onChange={(event) => setForm({ ...form, message: event.target.value })}
        />
      </div>
      {error && (
        <div className="rounded-lg border border-danger/30 bg-danger-soft p-3 text-sm text-danger" role="alert">
          {error}
        </div>
      )}
      <button type="submit" className="btn btn-primary w-fit" disabled={busy}>
        <Send className="h-4 w-4" aria-hidden />
        {busy ? 'Sending…' : 'Send message'}
      </button>
      <p className="text-xs text-muted">We only use these details to respond to your message. See our privacy notice.</p>
    </form>
  );
}
