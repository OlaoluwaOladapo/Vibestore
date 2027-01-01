'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { UserPlus } from 'lucide-react';
import { registerSchema } from '@vibestore/shared';
import { ApiError } from '@vibestore/api-client';
import { browserApi } from '@/lib/api';
import { useCart, useSession } from './providers';

const INITIAL = {
  firstName: '',
  lastName: '',
  email: '',
  phone: '',
  password: '',
  marketingOptIn: true,
  acceptTerms: false,
};

export function RegisterForm() {
  const router = useRouter();
  const { refresh, setUser } = useSession();
  const { refresh: refreshCart } = useCart();
  const [form, setForm] = useState(INITIAL);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  function set<K extends keyof typeof INITIAL>(key: K, value: (typeof INITIAL)[K]) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setErrors({});

    const parsed = registerSchema.safeParse({
      firstName: form.firstName,
      lastName: form.lastName,
      email: form.email,
      phone: form.phone || undefined,
      password: form.password,
      marketingOptIn: form.marketingOptIn,
      acceptTerms: form.acceptTerms ? true : undefined,
    });

    if (!parsed.success) {
      const next: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const key = issue.path.join('.') || '_';
        if (!next[key]) next[key] = issue.message;
      }
      setErrors(next);
      return;
    }

    setBusy(true);
    try {
      const session = await browserApi.auth.register(parsed.data);
      setUser(session.user);
      await Promise.all([refresh(), refreshCart()]);
      router.push('/account');
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
        setErrors(err.fieldErrors);
      } else {
        setError('Could not create your account. Please try again.');
      }
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto w-full max-w-md">
      <div className="card p-6 sm:p-8">
        <span className="grid h-11 w-11 place-items-center rounded-full bg-violet-soft text-violet">
          <UserPlus className="h-5 w-5" aria-hidden />
        </span>
        <h1 className="display mt-5 text-3xl text-ink">Create your account</h1>
        <p className="mt-1.5 text-sm text-muted">Faster checkout, saved items and order updates in one place.</p>

        <form onSubmit={submit} className="mt-6 grid gap-4" noValidate>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="firstName" className="label">
                First name
              </label>
              <input id="firstName" required autoComplete="given-name" className="input" value={form.firstName} onChange={(event) => set('firstName', event.target.value)} />
              {errors.firstName && <p className="mt-1 text-xs text-danger">{errors.firstName}</p>}
            </div>
            <div>
              <label htmlFor="lastName" className="label">
                Last name
              </label>
              <input id="lastName" required autoComplete="family-name" className="input" value={form.lastName} onChange={(event) => set('lastName', event.target.value)} />
              {errors.lastName && <p className="mt-1 text-xs text-danger">{errors.lastName}</p>}
            </div>
          </div>
          <div>
            <label htmlFor="email" className="label">
              Email
            </label>
            <input id="email" type="email" required autoComplete="email" className="input" value={form.email} onChange={(event) => set('email', event.target.value)} />
            {errors.email && <p className="mt-1 text-xs text-danger">{errors.email}</p>}
          </div>
          <div>
            <label htmlFor="phone" className="label">
              Phone <span className="font-normal text-muted">(optional)</span>
            </label>
            <input id="phone" type="tel" autoComplete="tel" className="input" value={form.phone} onChange={(event) => set('phone', event.target.value)} />
          </div>
          <div>
            <label htmlFor="password" className="label">
              Password
            </label>
            <input
              id="password"
              type="password"
              required
              autoComplete="new-password"
              className="input"
              value={form.password}
              onChange={(event) => set('password', event.target.value)}
            />
            <p className="mt-1 text-xs text-muted">At least 10 characters, with upper and lower case letters and a number.</p>
            {errors.password && <p className="mt-1 text-xs text-danger">{errors.password}</p>}
          </div>

          <label className="flex items-start gap-2 text-sm text-ink-soft">
            <input
              type="checkbox"
              checked={form.marketingOptIn}
              onChange={(event) => set('marketingOptIn', event.target.checked)}
              className="mt-1 h-4 w-4 rounded border-line-strong accent-violet"
            />
            Send me product news and curated picks. I can unsubscribe anytime.
          </label>
          <label className="flex items-start gap-2 text-sm text-ink-soft">
            <input
              type="checkbox"
              checked={form.acceptTerms}
              onChange={(event) => set('acceptTerms', event.target.checked)}
              className="mt-1 h-4 w-4 rounded border-line-strong accent-violet"
            />
            <span>
              I agree to the{' '}
              <Link href="/terms" className="text-violet underline underline-offset-2">
                terms
              </Link>{' '}
              and{' '}
              <Link href="/privacy" className="text-violet underline underline-offset-2">
                privacy notice
              </Link>
              .
            </span>
          </label>
          {errors.acceptTerms && <p className="text-xs text-danger">{errors.acceptTerms}</p>}

          {error && (
            <div className="rounded-lg border border-danger/30 bg-danger-soft p-3 text-sm text-danger" role="alert">
              {error}
            </div>
          )}

          <button type="submit" className="btn btn-primary w-full" disabled={busy}>
            {busy ? 'Creating account…' : 'Create account'}
          </button>
        </form>

        <p className="mt-5 text-center text-sm text-muted">
          Already have an account?{' '}
          <Link href="/sign-in" className="font-medium text-violet underline underline-offset-2">
            Sign in
          </Link>
        </p>
      </div>
    </div>
  );
}
