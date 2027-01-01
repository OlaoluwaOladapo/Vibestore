'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Home, Search, ShoppingBag, Sparkles, User } from 'lucide-react';
import { useCart } from './providers';

const ITEMS = [
  { href: '/', label: 'Home', icon: Home },
  { href: '/shop', label: 'Shop', icon: Search },
  { href: '/ai-shopping', label: 'Ask AI', icon: Sparkles, pop: true },
  { href: '/cart', label: 'Bag', icon: ShoppingBag },
  { href: '/account', label: 'You', icon: User },
];

export function MobileTabBar() {
  const pathname = usePathname();
  const { itemCount } = useCart();

  return (
    <nav
      className="fixed inset-x-0 bottom-0 z-40 border-t-2 border-ink bg-ink/95 pb-[env(safe-area-inset-bottom)] text-canvas backdrop-blur-md lg:hidden"
      aria-label="Mobile navigation"
    >
      <ul className="grid grid-cols-5 px-1">
        {ITEMS.map((item) => {
          const active = item.href === '/' ? pathname === '/' : pathname.startsWith(item.href);
          const Icon = item.icon;
          return (
            <li key={item.href}>
              <Link
                href={item.href}
                className="flex min-h-[4.1rem] flex-col items-center justify-center gap-1.5"
                aria-current={active ? 'page' : undefined}
              >
                <span
                  className={`relative grid h-8 w-12 place-items-center rounded-full border-2 transition-all ${
                    active
                      ? 'border-ink bg-lime text-ink'
                      : item.pop
                        ? 'border-violet bg-violet text-lime'
                        : 'border-transparent text-canvas/70'
                  }`}
                >
                  <Icon className={`h-[18px] w-[18px] ${item.pop && !active ? 'animate-spin-slow' : ''}`} strokeWidth={2.4} aria-hidden />
                  {item.href === '/cart' && itemCount > 0 && (
                    <span
                      key={itemCount}
                      className="animate-pop-badge absolute -right-2 -top-1.5 grid h-4 min-w-4 place-items-center rounded-full border border-ink bg-coral px-1 font-mono text-[9px] font-bold leading-none text-ink"
                    >
                      {itemCount > 9 ? '9+' : itemCount}
                    </span>
                  )}
                </span>
                <span
                  className={`mono text-[9.5px] font-bold uppercase tracking-[0.1em] ${
                    active ? 'text-lime' : 'text-canvas/65'
                  }`}
                >
                  {item.label}
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
