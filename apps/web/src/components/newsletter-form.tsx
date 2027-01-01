'use client';

import { useState } from 'react';
import { ArrowRight, Check } from 'lucide-react';
import { browserApi } from '@/lib/api';

export function NewsletterForm({ compact = false }: { compact?: boolean }) {
  const [email, setEmail] = useState('');
  const [state, setState] = useState<'idle' | 'loading' | 'done' | 'error'>('idle');
  const [message, setMessage] = useState('');

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setState('loading');
    setMessage('');
    try {
      await browserApi.http.request('/newsletter', { method: 'POST', body: { email, consent: true } });
      setState('done');
      setEmail('');
    } catch (error) {
      setState('error');
      setMessage(error instanceof Error ? error.message : 'Could not subscribe right now.');
    }
  }

  if (state === 'done') {
    return (
      <p className="flex items-center gap-2 font-display text-sm font-bold text-violet-ink">
        <span className="grid h-6 w-6 place-items-center rounded-full border-2 border-ink bg-lime">
          <Check className="h-3.5 w-3.5" strokeWidth={3} aria-hidden />
        </span>
        You&apos;re on the list. Watch your inbox.
      </p>
    );
  }

  return (
    <form onSubmit={submit} className={compact ? 'flex flex-col gap-2 sm:flex-row' : 'flex flex-col gap-2 sm:flex-row'}>
      <label htmlFor={compact ? 'newsletter-compact' : 'newsletter'} className="sr-only">
        Email address
      </label>
      <input
        id={compact ? 'newsletter-compact' : 'newsletter'}
        type="email"
        required
        value={email}
        onChange={(event) => setEmail(event.target.value)}
        className="input min-w-0 flex-1"
        placeholder="you@example.com"
        autoComplete="email"
      />
      <button type="submit" className="btn btn-primary shrink-0" disabled={state === 'loading'}>
        {state === 'loading' ? 'Joining…' : 'Join the list'}
        <ArrowRight className="h-4 w-4" aria-hidden />
      </button>
      {state === 'error' && <p className="text-sm text-danger sm:hidden">{message}</p>}
    </form>
  );
}
