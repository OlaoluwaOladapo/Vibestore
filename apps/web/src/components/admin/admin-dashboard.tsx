'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import {
  ArrowUpRight,
  BarChart3,
  Boxes,
  Building2,
  ClipboardList,
  FileClock,
  Package,
  Settings2,
  ShieldAlert,
  Users,
} from 'lucide-react';
import type { AdminDashboardDTO } from '@vibestore/shared';
import { permissionsForRole } from '@vibestore/shared';
import { ApiError } from '@vibestore/api-client';
import { browserApi } from '@/lib/api';
import { useSession } from '../providers';
import { formatDate, money, orderStatusStyle, titleCase } from '@/lib/format';
import { AdminCatalogue } from './admin-catalogue';
import { AdminOrders } from './admin-orders';
import { AdminPeople } from './admin-people';
import { AdminSettings } from './admin-settings';

type TabId =
  | 'overview'
  | 'orders'
  | 'products'
  | 'businesses'
  | 'customers'
  | 'promotions'
  | 'settings'
  | 'audit';

interface TabDef {
  id: TabId;
  label: string;
  icon: typeof BarChart3;
  permission: string;
  description: string;
}

const TABS: TabDef[] = [
  { id: 'overview', label: 'Overview', icon: BarChart3, permission: 'analytics.read', description: 'Store performance and live signals.' },
  { id: 'orders', label: 'Orders', icon: Package, permission: 'orders.read', description: 'Review orders, payments and fulfilment status.' },
  { id: 'products', label: 'Catalogue', icon: Boxes, permission: 'catalogue.read', description: 'Products, stock availability and price lists.' },
  { id: 'businesses', label: 'Business', icon: Building2, permission: 'business.review', description: 'Review business account applications.' },
  { id: 'customers', label: 'Customers', icon: Users, permission: 'customers.read', description: 'Customer accounts and access status.' },
  { id: 'promotions', label: 'Promotions', icon: ClipboardList, permission: 'settings.read', description: 'Discount codes and delivery options.' },
  { id: 'settings', label: 'Settings', icon: Settings2, permission: 'settings.read', description: 'Tax, inventory policy and store defaults.' },
  { id: 'audit', label: 'Audit log', icon: FileClock, permission: 'audit.read', description: 'Who changed what, and when.' },
];

export function AdminDashboard() {
  const { user, loading } = useSession();
  const [tab, setTab] = useState<TabId>('overview');

  useEffect(() => {
    if (!user) return;
    const allowed = TABS.filter((item) => permissionsForRole(user.role).includes(item.permission as never));
    if (allowed.length > 0 && !allowed.some((item) => item.id === tab)) {
      setTab(allowed[0].id);
    }
  }, [user, tab]);

  if (loading) {
    return (
      <div className="container-page py-10">
        <div className="skeleton h-72 rounded-2xl" />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="container-page py-16">
        <div className="panel mx-auto max-w-lg p-10 text-center">
          <span className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-canvas text-violet shadow-sm">
            <ShieldAlert className="h-6 w-6" aria-hidden />
          </span>
          <h1 className="display mt-5 text-3xl text-ink">Staff sign in required</h1>
          <p className="mt-2 text-sm text-muted">This area is restricted to authorised VibeStore team members.</p>
          <Link href="/sign-in?next=/admin" className="btn btn-primary btn-sm mt-6">
            Sign in
          </Link>
        </div>
      </div>
    );
  }

  const permissions = permissionsForRole(user.role);
  const can = (permission: string) => permissions.includes(permission as never);
  const visibleTabs = TABS.filter((item) => can(item.permission));

  if (visibleTabs.length === 0) {
    return (
      <div className="container-page py-16">
        <div className="panel mx-auto max-w-lg p-10 text-center">
          <span className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-danger-soft text-danger">
            <ShieldAlert className="h-6 w-6" aria-hidden />
          </span>
          <h1 className="display mt-5 text-3xl text-ink">No dashboard access</h1>
          <p className="mt-2 text-sm text-muted">
            Your account does not have permission to view the admin dashboard. Signed in as {user.email}.
          </p>
          <Link href="/" className="btn btn-outline btn-sm mt-6">
            Back to store
          </Link>
        </div>
      </div>
    );
  }

  const activeTab = visibleTabs.find((item) => item.id === tab) ?? visibleTabs[0];

  return (
    <div className="container-page py-8 sm:py-10">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="eyebrow mb-2">VibeStore operations</p>
          <h1 className="display text-4xl text-ink sm:text-5xl">Admin dashboard</h1>
          <p className="mt-2 text-sm text-muted">
            Signed in as <span className="font-medium text-ink-soft">{user.firstName} {user.lastName}</span> · {titleCase(user.role)}
          </p>
        </div>
        <Link href="/" className="btn btn-outline btn-sm">
          View store
          <ArrowUpRight className="h-4 w-4" aria-hidden />
        </Link>
      </header>

      <div className="mt-8 grid gap-6 lg:grid-cols-[15rem_1fr] lg:items-start">
        <nav className="no-scrollbar -mx-1 flex gap-1 overflow-x-auto px-1 pb-1 lg:sticky lg:top-28 lg:mx-0 lg:flex-col lg:overflow-visible lg:px-0" aria-label="Admin sections">
          {visibleTabs.map((item) => {
            const Icon = item.icon;
            const active = item.id === activeTab.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`inline-flex shrink-0 items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-left text-sm font-medium transition-colors ${
                  active ? 'bg-ink text-white' : 'text-ink-soft hover:bg-warm hover:text-ink'
                }`}
                aria-current={active ? 'page' : undefined}
              >
                <Icon className="h-4 w-4 shrink-0" aria-hidden />
                {item.label}
              </button>
            );
          })}
        </nav>

        <section className="min-w-0">
          <div className="mb-5">
            <h2 className="text-lg font-semibold text-ink">{activeTab.label}</h2>
            <p className="text-sm text-muted">{activeTab.description}</p>
          </div>

          {activeTab.id === 'overview' && <OverviewPanel />}
          {activeTab.id === 'orders' && <AdminOrders canWrite={can('orders.write')} />}
          {activeTab.id === 'products' && <AdminCatalogue user={user} />}
          {activeTab.id === 'businesses' && <AdminPeople section="businesses" canWrite={can('business.review')} />}
          {activeTab.id === 'customers' && <AdminPeople section="customers" canWrite={can('customers.write')} />}
          {activeTab.id === 'audit' && <AdminPeople section="audit" canWrite={false} />}
          {activeTab.id === 'promotions' && <AdminSettings section="promotions" canWrite={can('settings.write')} />}
          {activeTab.id === 'settings' && <AdminSettings section="settings" canWrite={can('settings.write')} />}
        </section>
      </div>
    </div>
  );
}

/* ------------------------------- overview -------------------------------- */

function OverviewPanel() {
  const [data, setData] = useState<AdminDashboardDTO | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    browserApi.admin
      .dashboard()
      .then(setData)
      .catch((err) => setError(err instanceof ApiError ? err.message : 'Could not load the dashboard.'));
  }, []);

  if (error) {
    return <div className="rounded-xl border border-danger/30 bg-danger-soft p-4 text-sm text-danger">{error}</div>;
  }
  if (!data) {
    return (
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }).map((_, index) => (
          <div key={index} className="skeleton h-28 rounded-2xl" />
        ))}
      </div>
    );
  }

  const currency = data.revenue.currency;
  const peak = Math.max(1, ...data.revenueSeries.map((point) => point.amountMinor));

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Paid revenue" value={money(data.revenue.totalMinor, currency)} hint={`${data.revenue.orderCount} paid orders`} />
        <StatCard label="Average order" value={money(data.revenue.averageOrderMinor, currency)} hint="Across paid orders" />
        <StatCard
          label="Customers"
          value={String(data.customers.total)}
          hint={`${data.customers.newThisMonth} new this month`}
        />
        <StatCard
          label="Needs attention"
          value={String(data.customers.pendingBusinesses + data.catalogue.outOfStockVariants + data.catalogue.lowStockVariants)}
          hint={`${data.customers.pendingBusinesses} business · ${data.catalogue.lowStockVariants} low stock · ${data.catalogue.outOfStockVariants} out of stock`}
        />
      </div>

      <div className="grid gap-6 xl:grid-cols-[1.4fr_1fr]">
        <section className="card p-5">
          <div className="flex items-center justify-between gap-3">
            <h3 className="text-sm font-semibold text-ink">Revenue trend</h3>
            <span className="text-xs text-muted">Daily paid revenue</span>
          </div>
          {data.revenueSeries.length === 0 ? (
            <p className="mt-6 text-sm text-muted">No paid orders in this period yet.</p>
          ) : (
            <div className="mt-5 flex h-40 items-end gap-1.5" role="img" aria-label="Daily revenue bar chart">
              {data.revenueSeries.map((point) => (
                <div key={point.date} className="group relative flex h-full flex-1 items-end">
                  <div
                    className="w-full rounded-t-md bg-violet/80 transition-colors group-hover:bg-violet"
                    style={{ height: `${Math.max(3, (point.amountMinor / peak) * 100)}%` }}
                  />
                  <span className="pointer-events-none absolute -top-7 left-1/2 hidden -translate-x-1/2 whitespace-nowrap rounded-md bg-ink px-2 py-1 text-[10px] text-white group-hover:block">
                    {point.date.slice(5)} · {money(point.amountMinor, currency)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="card p-5">
          <h3 className="text-sm font-semibold text-ink">Orders by status</h3>
          {data.ordersByStatus.length === 0 ? (
            <p className="mt-4 text-sm text-muted">No orders yet.</p>
          ) : (
            <ul className="mt-4 space-y-2">
              {data.ordersByStatus.map((row) => (
                <li key={row.status} className="flex items-center justify-between gap-3 text-sm">
                  <span className={`badge ${orderStatusStyle(row.status)}`}>{titleCase(row.status)}</span>
                  <span className="font-semibold text-ink">{row.count}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <div className="grid gap-6 xl:grid-cols-2">
        <section className="card p-5">
          <h3 className="text-sm font-semibold text-ink">Recent orders</h3>
          {data.recentOrders.length === 0 ? (
            <p className="mt-4 text-sm text-muted">No orders yet.</p>
          ) : (
            <ul className="mt-3 divide-y divide-line">
              {data.recentOrders.map((order) => (
                <li key={order.id} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                  <div className="min-w-0">
                    <p className="font-medium text-ink">{order.number}</p>
                    <p className="text-xs text-muted">{formatDate(order.placedAt)} · {order.itemCount} items</p>
                  </div>
                  <span className={`badge ${orderStatusStyle(order.status)}`}>{titleCase(order.status)}</span>
                  <span className="shrink-0 font-medium text-ink">{money(order.totalMinor, order.currency)}</span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="card p-5">
          <h3 className="text-sm font-semibold text-ink">Top products</h3>
          {data.topProducts.length === 0 ? (
            <p className="mt-4 text-sm text-muted">Top products appear once orders are paid.</p>
          ) : (
            <ul className="mt-3 divide-y divide-line">
              {data.topProducts.map((product) => (
                <li key={product.productId} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                  <div className="min-w-0">
                    <p className="truncate font-medium text-ink">{product.name}</p>
                    <p className="text-xs text-muted">{product.quantity} sold</p>
                  </div>
                  <span className="shrink-0 font-medium text-ink">{money(product.revenueMinor, currency)}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <MiniStat label="Active products" value={data.catalogue.activeProducts} />
        <MiniStat label="Draft products" value={data.catalogue.draftProducts} />
        <MiniStat label="Low stock variants" value={data.catalogue.lowStockVariants} />
      </div>
    </div>
  );
}

function StatCard({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="card p-5">
      <p className="text-xs font-medium uppercase tracking-wide text-muted">{label}</p>
      <p className="mt-2 text-2xl font-semibold tracking-tight text-ink">{value}</p>
      {hint && <p className="mt-1 text-xs text-muted">{hint}</p>}
    </div>
  );
}

function MiniStat({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-xl border border-line bg-warm p-4">
      <p className="text-xs text-muted">{label}</p>
      <p className="mt-1 text-xl font-semibold text-ink">{value}</p>
    </div>
  );
}
