'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useState } from 'react';
import { LogIn } from 'lucide-react';
import { ApiError } from '@vibestore/api-client';
import { browserApi } from '@/lib/api';
import { useCart, useSession } from './providers';

export function SignInForm() {
  const router = useRouter();
  const params = useSearchParams();
  const { refresh, setUser } = useSession();
  const { refresh: refreshCart } = useCart();
  const next = params.get('next') ?? '/account';
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const session = await browserApi.auth.login({ email, password });
      setUser(session.user);
      await Promise.all([refresh(), refreshCart()]);
      router.push(next);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not sign you in. Please try again.');
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto w-full max-w-md">
      <div className="card p-6 sm:p-8">
        <span className="grid h-11 w-11 place-items-center rounded-full bg-violet-soft text-violet">
          <LogIn className="h-5 w-5" aria-hidden />
        </span>
        <h1 className="display mt-5 text-3xl text-ink">Welcome back</h1>
        <p className="mt-1.5 text-sm text-muted">Sign in to see your orders, saved items and business pricing.</p>

        <form onSubmit={submit} className="mt-6 grid gap-4">
          <div>
            <label htmlFor="email" className="label">
              Email
            </label>
            <input
              id="email"
              type="email"
              required
              autoComplete="email"
              className="input"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
            />
          </div>
          <div>
            <div className="flex items-center justify-between">
              <label htmlFor="password" className="label">
                Password
              </label>
              <Link href="/forgot-password" className="mb-1.5 text-xs font-medium text-violet underline underline-offset-2">
                Forgot password?
              </Link>
            </div>
            <input
              id="password"
              type="password"
              required
              autoComplete="current-password"
              className="input"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
            />
          </div>

          {error && (
            <div className="rounded-lg border border-danger/30 bg-danger-soft p-3 text-sm text-danger" role="alert">
              {error}
            </div>
          )}

          <button type="submit" className="btn btn-primary w-full" disabled={busy}>
            {busy ? 'Signing in…' : 'Sign in'}
          </button>
        </form>

        <p className="mt-5 text-center text-sm text-muted">
          New to VibeStore?{' '}
          <Link href="/register" className="font-medium text-violet underline underline-offset-2">
            Create an account
          </Link>
        </p>
      </div>
    </div>
  );
}
