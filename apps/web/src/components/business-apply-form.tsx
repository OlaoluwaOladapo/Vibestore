'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { CheckCircle2 } from 'lucide-react';
import { ApiError } from '@vibestore/api-client';
import { browserApi } from '@/lib/api';
import { useSession } from './providers';

const INITIAL = {
  businessName: '',
  registrationNumber: '',
  taxId: '',
  industry: '',
  contactEmail: '',
  contactPhone: '',
  monthlyVolume: '',
  website: '',
  notes: '',
};

export function BusinessApplyForm() {
  const router = useRouter();
  const { user, loading } = useSession();
  const [form, setForm] = useState(INITIAL);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  function set<K extends keyof typeof INITIAL>(key: K, value: string) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await browserApi.business.apply({
        businessName: form.businessName,
        registrationNumber: form.registrationNumber || undefined,
        taxId: form.taxId || undefined,
        industry: form.industry || undefined,
        contactEmail: form.contactEmail || undefined,
        contactPhone: form.contactPhone || undefined,
        monthlyVolume: form.monthlyVolume || undefined,
        website: form.website || undefined,
        notes: form.notes || undefined,
      });
      setDone(true);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not submit the application.');
    } finally {
      setBusy(false);
    }
  }

  if (loading) return <div className="skeleton h-96 rounded-2xl" />;

  if (!user) {
    return (
      <div className="panel mx-auto max-w-lg p-10 text-center">
        <h1 className="display text-3xl text-ink">Apply for a business account</h1>
        <p className="mt-2 text-sm text-muted">Sign in or create an account first, then submit your business details.</p>
        <div className="mt-6 flex justify-center gap-3">
          <Link href="/sign-in?next=/business/apply" className="btn btn-primary btn-sm">
            Sign in
          </Link>
          <Link href="/register" className="btn btn-outline btn-sm">
            Create an account
          </Link>
        </div>
      </div>
    );
  }

  if (done) {
    return (
      <div className="panel mx-auto max-w-lg p-10 text-center">
        <span className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-success-soft text-success">
          <CheckCircle2 className="h-7 w-7" aria-hidden />
        </span>
        <h1 className="display mt-5 text-3xl text-ink">Application submitted</h1>
        <p className="mt-2 text-sm text-muted">
          Our team will review your business details. You&apos;ll see the status in your business account. Retail pricing applies
          until approval.
        </p>
        <div className="mt-6 flex justify-center gap-3">
          <Link href="/business" className="btn btn-primary btn-sm">
            View business account
          </Link>
          <button type="button" onClick={() => router.push('/shop')} className="btn btn-outline btn-sm">
            Continue shopping
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-2xl">
      <header className="mb-6">
        <p className="eyebrow mb-3">Business application</p>
        <h1 className="display text-4xl text-ink">Tell us about your business</h1>
        <p className="mt-3 text-sm text-muted">
          We review every application. Required fields are marked; registration and tax references are optional at this stage.
        </p>
      </header>

      <form onSubmit={submit} className="card grid gap-4 p-6">
        <div>
          <label htmlFor="businessName" className="label">
            Registered business name
          </label>
          <input id="businessName" required className="input" value={form.businessName} onChange={(event) => set('businessName', event.target.value)} />
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="registrationNumber" className="label">
              Registration number <span className="font-normal text-muted">(optional)</span>
            </label>
            <input id="registrationNumber" className="input" value={form.registrationNumber} onChange={(event) => set('registrationNumber', event.target.value)} />
          </div>
          <div>
            <label htmlFor="taxId" className="label">
              Tax ID <span className="font-normal text-muted">(optional)</span>
            </label>
            <input id="taxId" className="input" value={form.taxId} onChange={(event) => set('taxId', event.target.value)} />
          </div>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="industry" className="label">
              Industry
            </label>
            <input id="industry" className="input" placeholder="Design, hospitality, retail…" value={form.industry} onChange={(event) => set('industry', event.target.value)} />
          </div>
          <div>
            <label htmlFor="monthlyVolume" className="label">
              Approx. monthly volume
            </label>
            <input id="monthlyVolume" className="input" placeholder="e.g. ₦500,000" value={form.monthlyVolume} onChange={(event) => set('monthlyVolume', event.target.value)} />
          </div>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="contactEmail" className="label">
              Contact email
            </label>
            <input id="contactEmail" type="email" className="input" value={form.contactEmail} onChange={(event) => set('contactEmail', event.target.value)} />
          </div>
          <div>
            <label htmlFor="contactPhone" className="label">
              Contact phone
            </label>
            <input id="contactPhone" className="input" value={form.contactPhone} onChange={(event) => set('contactPhone', event.target.value)} />
          </div>
        </div>
        <div>
          <label htmlFor="website" className="label">
            Website <span className="font-normal text-muted">(optional)</span>
          </label>
          <input id="website" className="input" placeholder="https://" value={form.website} onChange={(event) => set('website', event.target.value)} />
        </div>
        <div>
          <label htmlFor="notes" className="label">
            Anything else we should know?
          </label>
          <textarea id="notes" className="input textarea" maxLength={1000} value={form.notes} onChange={(event) => set('notes', event.target.value)} />
        </div>

        {error && (
          <div className="rounded-lg border border-danger/30 bg-danger-soft p-3 text-sm text-danger" role="alert">
            {error}
          </div>
        )}

        <button type="submit" className="btn btn-primary w-fit" disabled={busy}>
          {busy ? 'Submitting…' : 'Submit application'}
        </button>
        <p className="text-xs text-muted">
          By submitting you confirm the details are accurate and agree to be contacted about your application.
        </p>
      </form>
    </div>
  );
}
