'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { CheckCircle2, KeyRound, Mail } from 'lucide-react';
import { passwordSchema } from '@vibestore/shared';
import { browserApi } from '@/lib/api';

export function ForgotPasswordForm() {
  const [email, setEmail] = useState('');
  const [state, setState] = useState<'idle' | 'loading' | 'done'>('idle');
  const [error, setError] = useState<string | null>(null);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setState('loading');
    setError(null);
    try {
      await browserApi.auth.forgotPassword(email);
      setState('done');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not send the reset link.');
      setState('idle');
    }
  }

  return (
    <div className="mx-auto w-full max-w-md">
      <div className="card p-6 sm:p-8">
        <span className="grid h-11 w-11 place-items-center rounded-full bg-violet-soft text-violet">
          <Mail className="h-5 w-5" aria-hidden />
        </span>
        <h1 className="display mt-5 text-3xl text-ink">Reset your password</h1>
        <p className="mt-1.5 text-sm text-muted">Enter your account email and we&apos;ll send a reset link if it matches an account.</p>

        {state === 'done' ? (
          <div className="mt-6 rounded-xl border border-success/30 bg-success-soft p-4 text-sm text-success">
            <p className="flex items-center gap-2 font-medium">
              <CheckCircle2 className="h-4 w-4" aria-hidden /> Check your inbox
            </p>
            <p className="mt-1.5 text-success/90">
              If an account exists for that email, a reset link has been sent. In this demo environment, transactional email is not
              connected yet, so the link is written to the API log instead.
            </p>
            <Link href="/sign-in" className="btn btn-outline btn-sm mt-4">
              Back to sign in
            </Link>
          </div>
        ) : (
          <form onSubmit={submit} className="mt-6 grid gap-4">
            <div>
              <label htmlFor="email" className="label">
                Email
              </label>
              <input id="email" type="email" required autoComplete="email" className="input" value={email} onChange={(event) => setEmail(event.target.value)} />
            </div>
            {error && <p className="text-sm text-danger">{error}</p>}
            <button type="submit" className="btn btn-primary w-full" disabled={state === 'loading'}>
              {state === 'loading' ? 'Sending…' : 'Send reset link'}
            </button>
          </form>
        )}

        <p className="mt-5 text-center text-sm text-muted">
          Remembered it?{' '}
          <Link href="/sign-in" className="font-medium text-violet underline underline-offset-2">
            Sign in
          </Link>
        </p>
      </div>
    </div>
  );
}

export function ResetPasswordForm() {
  const params = useSearchParams();
  const token = params.get('token') ?? '';
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [state, setState] = useState<'idle' | 'loading' | 'done'>('idle');
  const [error, setError] = useState<string | null>(null);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    const parsed = passwordSchema.safeParse(password);
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Choose a stronger password.');
      return;
    }
    if (password !== confirm) {
      setError('Passwords do not match.');
      return;
    }
    setState('loading');
    try {
      await browserApi.auth.resetPassword(token, password);
      setState('done');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not reset your password.');
      setState('idle');
    }
  }

  if (!token) {
    return (
      <div className="panel mx-auto max-w-md p-8 text-center">
        <p className="text-sm text-muted">This reset link is missing its token.</p>
        <Link href="/forgot-password" className="btn btn-outline btn-sm mt-4">
          Request a new link
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-md">
      <div className="card p-6 sm:p-8">
        <span className="grid h-11 w-11 place-items-center rounded-full bg-violet-soft text-violet">
          <KeyRound className="h-5 w-5" aria-hidden />
        </span>
        <h1 className="display mt-5 text-3xl text-ink">Choose a new password</h1>

        {state === 'done' ? (
          <div className="mt-6 rounded-xl border border-success/30 bg-success-soft p-4 text-sm text-success">
            <p className="flex items-center gap-2 font-medium">
              <CheckCircle2 className="h-4 w-4" aria-hidden /> Password updated
            </p>
            <Link href="/sign-in" className="btn btn-primary btn-sm mt-4">
              Sign in
            </Link>
          </div>
        ) : (
          <form onSubmit={submit} className="mt-6 grid gap-4">
            <div>
              <label htmlFor="password" className="label">
                New password
              </label>
              <input id="password" type="password" required autoComplete="new-password" className="input" value={password} onChange={(event) => setPassword(event.target.value)} />
            </div>
            <div>
              <label htmlFor="confirm" className="label">
                Confirm new password
              </label>
              <input id="confirm" type="password" required autoComplete="new-password" className="input" value={confirm} onChange={(event) => setConfirm(event.target.value)} />
            </div>
            {error && <p className="text-sm text-danger">{error}</p>}
            <button type="submit" className="btn btn-primary w-full" disabled={state === 'loading'}>
              {state === 'loading' ? 'Updating…' : 'Update password'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}

export function VerifyEmailClient() {
  const params = useSearchParams();
  const token = params.get('token') ?? '';
  const [state, setState] = useState<'loading' | 'done' | 'error'>('loading');
  const [message, setMessage] = useState('');

  useEffect(() => {
    if (!token) {
      setState('error');
      setMessage('This verification link is missing its token.');
      return;
    }
    browserApi.auth
      .verifyEmail(token)
      .then(() => setState('done'))
      .catch((err) => {
        setState('error');
        setMessage(err instanceof Error ? err.message : 'Could not verify this email.');
      });
  }, [token]);

  return (
    <div className="panel mx-auto max-w-md p-8 text-center">
      {state === 'loading' && <p className="text-sm text-muted">Verifying your email…</p>}
      {state === 'done' && (
        <>
          <span className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-success-soft text-success">
            <CheckCircle2 className="h-7 w-7" aria-hidden />
          </span>
          <h1 className="display mt-5 text-2xl text-ink">Email verified</h1>
          <p className="mt-2 text-sm text-muted">Your account email is confirmed.</p>
          <Link href="/account" className="btn btn-primary btn-sm mt-5">
            Go to account
          </Link>
        </>
      )}
      {state === 'error' && (
        <>
          <h1 className="display text-2xl text-ink">Verification failed</h1>
          <p className="mt-2 text-sm text-danger">{message}</p>
          <Link href="/help" className="btn btn-outline btn-sm mt-5">
            Get help
          </Link>
        </>
      )}
    </div>
  );
}
