import { Suspense } from 'react';
import type { Metadata } from 'next';
import { AiChat } from '@/components/ai-chat';

export const metadata: Metadata = {
  title: 'AI shopping assistant',
  description: 'Tell VibeStore what you need and get grounded recommendations from the live catalogue.',
};

export default function AiShoppingPage() {
  return (
    <div className="bg-warm/60">
      <div className="container-page py-10 sm:py-14">
        <Suspense fallback={<div className="skeleton mx-auto h-[34rem] max-w-3xl rounded-2xl" />}>
          <AiChat />
        </Suspense>
      </div>
    </div>
  );
}
