'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { ArrowRight, ArrowUpRight, Menu, Search, ShoppingBag, Sparkles, User, X } from 'lucide-react';
import { useCart, useSession } from './providers';
import { initials } from '@/lib/format';

const NAV = [
  { href: '/shop', label: 'Shop' },
  { href: '/collections', label: 'Collections' },
  { href: '/categories', label: 'Categories' },
  { href: '/business', label: 'Business' },
];

const AI_LINK = { href: '/ai-shopping', label: 'Ask the assistant' };

export function SiteHeader() {
  const pathname = usePathname();
  const router = useRouter();
  const { user, loading } = useSession();
  const { itemCount } = useCart();
  const [query, setQuery] = useState('');
  const [menuOpen, setMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const searchRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setMenuOpen(false);
    setSearchOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (searchOpen) {
      const frame = requestAnimationFrame(() => searchRef.current?.focus());
      return () => cancelAnimationFrame(frame);
    }
  }, [searchOpen]);

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setSearchOpen(false);
        setMenuOpen(false);
      }
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  function submitSearch(event: React.FormEvent) {
    event.preventDefault();
    const trimmed = query.trim();
    setSearchOpen(false);
    router.push(trimmed ? `/search?q=${encodeURIComponent(trimmed)}` : '/shop');
  }

  const isAdmin = user && ['SUPPORT', 'ADMIN', 'SUPER_ADMIN'].includes(user.role);
  const aiActive = pathname === AI_LINK.href || pathname.startsWith(`${AI_LINK.href}/`);

  return (
    <header className="sticky top-0 z-50">
      {/* announcement strip */}
      <div className="border-b-2 border-ink bg-violet text-white">
        <div className="container-page flex h-9 items-center justify-center gap-2.5 text-center">
          <Sparkles className="h-3.5 w-3.5 shrink-0 text-lime" aria-hidden />
          <span className="mono truncate text-[10px] font-bold uppercase tracking-[0.12em] sm:hidden">
            Original tees. Real prices. Ask anything.
          </span>
          <span className="mono hidden truncate text-[10.5px] font-bold uppercase tracking-[0.14em] sm:inline">
            Original T-shirt designs · Real prices · Live stock — ask the assistant anything
          </span>
          <Link
            href={AI_LINK.href}
            className="mono hidden shrink-0 items-center gap-1 rounded-full border border-white/40 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-[0.1em] text-lime transition-colors hover:border-lime hover:bg-lime hover:text-ink lg:inline-flex"
          >
            Try it
            <ArrowUpRight className="h-3 w-3" aria-hidden />
          </Link>
        </div>
      </div>

      <div className="bg-canvas/95 backdrop-blur-md border-b-2 border-ink">
        <div className="container-page flex h-16 items-center justify-between gap-2 sm:h-[70px]">
          {/* left: mobile menu + logo */}
          <div className="flex items-center gap-1 sm:gap-2">
            <button
              type="button"
              className={`grid h-10 w-10 place-items-center rounded-full border-2 border-ink transition-all lg:hidden ${
                menuOpen ? 'bg-violet text-white' : 'bg-white text-ink hover:bg-lime'
              }`}
              aria-label={menuOpen ? 'Close menu' : 'Open menu'}
              aria-expanded={menuOpen}
              aria-controls="mobile-menu"
              onClick={() => {
                setMenuOpen((open) => !open);
                setSearchOpen(false);
              }}
            >
              {menuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>

            <Link href="/" className="group inline-flex items-center gap-2" aria-label="VibeStore home">
              <span className="grid h-8 w-8 place-items-center rounded-full border-2 border-ink bg-lime transition-transform duration-300 group-hover:rotate-90 sm:h-9 sm:w-9">
                <Sparkles className="h-4 w-4 text-ink" strokeWidth={2.6} aria-hidden />
              </span>
              <span className="font-display text-[1.5rem] font-extrabold leading-none tracking-[-0.055em] text-ink sm:text-[1.65rem]">
                Vibe<span className="text-violet">Store</span>
              </span>
            </Link>
          </div>

          {/* centre: nav pills */}
          <nav aria-label="Primary" className="hidden items-center gap-0.5 lg:flex">
            {NAV.map((item) => {
              const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? 'page' : undefined}
                  className={`rounded-full border-2 px-3.5 py-2 font-display text-[13.5px] font-bold tracking-[-0.01em] transition-all duration-150 ${
                    active
                      ? 'border-ink bg-ink text-canvas'
                      : 'border-transparent text-ink hover:-translate-y-0.5 hover:border-ink hover:bg-lime'
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
            <Link
              href={AI_LINK.href}
              aria-current={aiActive ? 'page' : undefined}
              className={`ml-1.5 inline-flex items-center gap-1.5 rounded-full border-2 border-ink px-4 py-2 font-display text-[13.5px] font-bold tracking-[-0.01em] shadow-[3px_3px_0_0_var(--color-ink)] transition-all duration-150 hover:-translate-y-0.5 hover:shadow-[5px_5px_0_0_var(--color-ink)] ${
                aiActive ? 'bg-ink text-canvas' : 'bg-violet text-white hover:bg-ink'
              }`}
            >
              <Sparkles className="h-3.5 w-3.5 text-lime" aria-hidden />
              {AI_LINK.label}
            </Link>
          </nav>

          {/* right: actions */}
          <div className="flex items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={() => {
                setSearchOpen((open) => !open);
                setMenuOpen(false);
              }}
              aria-expanded={searchOpen}
              aria-controls="site-search-panel"
              aria-label={searchOpen ? 'Close search' : 'Search products'}
              className={`grid h-10 w-10 place-items-center rounded-full border-2 border-ink transition-all hover:-translate-y-0.5 ${
                searchOpen ? 'bg-violet text-white' : 'bg-white text-ink hover:bg-lime'
              }`}
            >
              {searchOpen ? <X className="h-[18px] w-[18px]" /> : <Search className="h-[18px] w-[18px]" />}
            </button>

            <Link
              href={user ? '/account' : '/sign-in'}
              aria-label={user ? `Your account, ${user.firstName}` : 'Sign in'}
              title={user ? `Hi, ${user.firstName}` : 'Sign in'}
              className="hidden h-10 w-10 place-items-center rounded-full border-2 border-ink bg-white text-ink transition-all hover:-translate-y-0.5 hover:bg-lime sm:grid"
            >
              {loading ? (
                <span className="skeleton h-5 w-5 rounded-full" />
              ) : user ? (
                <span className="font-display text-[13px] font-extrabold leading-none">{initials(user.firstName, user.lastName)}</span>
              ) : (
                <User className="h-[18px] w-[18px]" aria-hidden />
              )}
            </Link>

            <Link
              href="/cart"
              aria-label={`Bag, ${itemCount} item${itemCount === 1 ? '' : 's'}`}
              className="inline-flex h-10 items-center gap-2 rounded-full border-2 border-ink bg-ink pl-3 pr-1.5 text-canvas shadow-[3px_3px_0_0_var(--color-violet)] transition-all duration-150 hover:-translate-y-0.5 hover:bg-violet hover:shadow-[5px_5px_0_0_var(--color-ink)]"
            >
              <ShoppingBag className="h-[17px] w-[17px]" aria-hidden />
              <span className="hidden font-display text-[13px] font-bold sm:inline">Bag</span>
              <span
                key={itemCount}
                className={`grid h-6 min-w-6 place-items-center rounded-full bg-lime px-1.5 font-mono text-[11px] font-bold leading-none text-ink ${
                  itemCount > 0 ? 'animate-pop-badge' : ''
                }`}
              >
                {itemCount > 99 ? '99+' : itemCount}
              </span>
            </Link>
          </div>
        </div>

        {/* inline search drawer */}
        {searchOpen && (
          <div id="site-search-panel" className="absolute inset-x-0 top-full z-50 border-y-2 border-ink bg-lime shadow-[5px_5px_0_0_var(--color-ink)]">
            <form onSubmit={submitSearch} role="search" className="container-page flex items-center gap-2 py-3">
              <Search className="hidden h-5 w-5 shrink-0 text-ink sm:block" aria-hidden />
              <label htmlFor="site-search" className="sr-only">
                Search products
              </label>
              <input
                ref={searchRef}
                id="site-search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                className="h-11 min-w-0 flex-1 rounded-xl border-2 border-ink bg-white px-3.5 text-[14px] font-medium text-ink outline-none placeholder:text-muted/80 focus:shadow-[3px_3px_0_0_var(--color-violet)]"
                placeholder="Search the rail — graphic, long sleeve, cropped…"
                autoComplete="off"
              />
              <button
                type="submit"
                aria-label="Search"
                className="inline-flex h-11 shrink-0 items-center gap-1.5 rounded-xl border-2 border-ink bg-ink px-4 font-display text-[14px] font-extrabold text-canvas transition-transform hover:-translate-y-0.5"
              >
                <span className="hidden sm:inline">Search</span>
                <ArrowRight className="h-4 w-4" aria-hidden />
              </button>
            </form>
          </div>
        )}

        {/* mobile / tablet menu */}
        {menuOpen && (
          <div id="mobile-menu" className="absolute inset-x-0 top-full z-50 max-h-[calc(100dvh-12rem)] overflow-y-auto border-y-2 border-ink bg-ink text-canvas shadow-[5px_5px_0_0_var(--color-ink)] lg:hidden">
            <nav aria-label="Mobile" className="container-page py-4">
              <ul className="divide-y divide-white/10 border-y border-white/10">
                {[...NAV, { href: AI_LINK.href, label: AI_LINK.label, accent: true }].map((item, index) => (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      onClick={() => setMenuOpen(false)}
                      className="group flex items-center justify-between gap-4 py-3.5"
                    >
                      <span className="flex items-baseline gap-3">
                        <span className="mono text-[11px] font-bold text-lime">0{index + 1}</span>
                        <span
                          className={`font-display text-[1.9rem] font-extrabold leading-none tracking-[-0.045em] transition-colors sm:text-[2.2rem] ${
                            'accent' in item && item.accent ? 'text-lime group-hover:text-white' : 'text-canvas group-hover:text-lime'
                          }`}
                        >
                          {item.label}
                        </span>
                      </span>
                      <ArrowUpRight className="h-5 w-5 shrink-0 text-canvas/60 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" aria-hidden />
                    </Link>
                  </li>
                ))}
              </ul>

              <div className="mt-5 flex flex-col gap-3 pb-2">
                {isAdmin && (
                  <Link href="/admin" onClick={() => setMenuOpen(false)} className="btn btn-light w-full">
                    Admin dashboard
                  </Link>
                )}
                {user ? (
                  <Link href="/account" onClick={() => setMenuOpen(false)} className="btn btn-lime w-full">
                    Your account · {user.firstName}
                    <ArrowRight className="h-4 w-4" aria-hidden />
                  </Link>
                ) : (
                  <>
                    <Link href="/register" onClick={() => setMenuOpen(false)} className="btn btn-lime w-full">
                      Create an account
                      <ArrowRight className="h-4 w-4" aria-hidden />
                    </Link>
                    <Link
                      href="/sign-in"
                      onClick={() => setMenuOpen(false)}
                      className="text-center font-display text-sm font-bold text-canvas underline decoration-lime decoration-2 underline-offset-4"
                    >
                      Already have an account? Sign in
                    </Link>
                  </>
                )}
              </div>
            </nav>
          </div>
        )}
      </div>
    </header>
  );
}
