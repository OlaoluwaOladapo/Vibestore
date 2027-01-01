import type { Metadata } from 'next';
import { BusinessApplyForm } from '@/components/business-apply-form';

export const metadata: Metadata = { title: 'Apply for a business account' };

export default function BusinessApplyPage() {
  return (
    <div className="container-page py-10 sm:py-14">
      <BusinessApplyForm />
    </div>
  );
}
