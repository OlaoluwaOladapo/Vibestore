import Link from 'next/link';

export default function NotFound() {
  return (
    <div className="container-page py-20 sm:py-28">
      <div className="mx-auto max-w-lg text-center">
        <p className="eyebrow mb-4">404 — Page not found</p>
        <h1 className="display text-5xl text-ink sm:text-6xl">
          This page has <span className="italic text-violet">wandered off.</span>
        </h1>
        <p className="mx-auto mt-5 max-w-md text-sm leading-relaxed text-muted">
          The page you&apos;re looking for may have moved or no longer exists. Try the shop, or ask the assistant to point you in
          the right direction.
        </p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <Link href="/shop" className="btn btn-primary">
            Browse the shop
          </Link>
          <Link href="/ai-shopping" className="btn btn-outline">
            Ask the assistant
          </Link>
        </div>
      </div>
    </div>
  );
}
