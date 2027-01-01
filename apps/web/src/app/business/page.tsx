import type { Metadata } from 'next';
import { BusinessClient } from '@/components/business-client';

export const metadata: Metadata = { title: 'Business purchasing' };

export default function BusinessPage() {
  return (
    <div className="container-page py-10 sm:py-14">
      <BusinessClient />
    </div>
  );
}
