import { formatMoney, type AvailabilityState } from '@vibestore/shared';

export function money(amountMinor: number, currency = 'NGN'): string {
  return formatMoney(amountMinor, currency);
}

export function formatDate(value: string | Date): string {
  const date = typeof value === 'string' ? new Date(value) : value;
  return new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }).format(date);
}

export function formatDateTime(value: string | Date): string {
  const date = typeof value === 'string' ? new Date(value) : value;
  return new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

export function titleCase(value: string): string {
  return value
    .toLowerCase()
    .split(/[_\s-]+/)
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
}

const AVAILABILITY_STYLES: Record<AvailabilityState, { dot: string; text: string; label: string }> = {
  IN_STOCK: { dot: 'bg-success', text: 'text-success', label: 'In stock' },
  LOW_STOCK: { dot: 'bg-warning', text: 'text-warning', label: 'Low stock' },
  BACKORDER: { dot: 'bg-warning', text: 'text-warning', label: 'Backorder' },
  PREORDER: { dot: 'bg-violet', text: 'text-violet', label: 'Pre-order' },
  OUT_OF_STOCK: { dot: 'bg-muted', text: 'text-muted', label: 'Out of stock' },
  DISCONTINUED: { dot: 'bg-muted', text: 'text-muted', label: 'Discontinued' },
};

export function availabilityStyle(state: AvailabilityState) {
  return AVAILABILITY_STYLES[state] ?? AVAILABILITY_STYLES.OUT_OF_STOCK;
}

export const ORDER_STATUS_STYLES: Record<string, string> = {
  PENDING_PAYMENT: 'bg-warning-soft text-warning',
  PAID: 'bg-success-soft text-success',
  PROCESSING: 'bg-violet-soft text-violet-ink',
  READY_FOR_FULFILMENT: 'bg-violet-soft text-violet-ink',
  SHIPPED: 'bg-violet-soft text-violet-ink',
  DELIVERED: 'bg-success-soft text-success',
  CANCELLED: 'bg-danger-soft text-danger',
  REFUNDED: 'bg-danger-soft text-danger',
};

export function orderStatusStyle(status: string): string {
  return ORDER_STATUS_STYLES[status] ?? 'bg-warm text-muted';
}

export function initials(firstName?: string | null, lastName?: string | null): string {
  return `${(firstName ?? '').charAt(0)}${(lastName ?? '').charAt(0)}`.toUpperCase() || 'VS';
}

export function pluralise(count: number, singular: string, plural = `${singular}s`): string {
  return `${count} ${count === 1 ? singular : plural}`;
}
