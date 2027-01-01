'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect } from 'react';

/** Landing page for hosted payment providers. Normalises the reference and continues. */
export function CallbackClient() {
  const router = useRouter();
  const params = useSearchParams();

  useEffect(() => {
    const reference =
      params.get('reference') ?? params.get('referenceId') ?? params.get('tx_ref') ?? params.get('trxref') ?? '';
    const order = params.get('order') ?? '';
    if (reference) {
      router.replace(`/checkout/success?reference=${encodeURIComponent(reference)}${order ? `&order=${encodeURIComponent(order)}` : ''}`);
    }
  }, [params, router]);

  return <div className="skeleton mx-auto h-64 max-w-xl rounded-2xl" />;
}
