/**
 * API data-transfer contracts shared by the NestJS API, Next.js web app and
 * Expo mobile app. Keep these serialisable and free of framework types.
 */
import type { AvailabilityState } from './availability';
import type { Role } from './permissions';

export interface ApiErrorBody {
  error: {
    code: string;
    message: string;
    details?: unknown;
    requestId?: string;
  };
}

/* -------------------------------------------------------------------------- */
/* Catalogue                                                                  */
/* -------------------------------------------------------------------------- */

export interface ProductImageDTO {
  url: string;
  alt: string;
  width?: number;
  height?: number;
}

export interface PriceDTO {
  amountMinor: number;
  compareAtMinor: number | null;
  currency: string;
  /** True when a quantity-break price was applied. */
  breakApplied?: boolean;
  /** Quantity at which this price applies (1 = base price). */
  minQuantity?: number;
}

export interface AvailabilityDTO {
  state: AvailabilityState;
  label: string;
  purchasable: boolean;
  lowStock: boolean;
  leadTimeDays: number | null;
  policy: string;
}

export interface CategoryRefDTO {
  slug: string;
  name: string;
}

export interface ProductCardDTO {
  id: string;
  slug: string;
  name: string;
  tagline: string | null;
  category: CategoryRefDTO;
  image: ProductImageDTO | null;
  price: PriceDTO;
  availability: AvailabilityDTO;
  badge: string | null;
  variantCount: number;
  createdAt: string;
}

export interface VariantDTO {
  id: string;
  sku: string;
  name: string;
  options: Record<string, string>;
  price: PriceDTO;
  availability: AvailabilityDTO;
  label: string;
  maxQuantity: number | null;
}

export interface ProductDetailDTO extends Omit<ProductCardDTO, 'variantCount'> {
  description: string;
  highlights: string[];
  attributes: Record<string, string>;
  media: ProductImageDTO[];
  variants: VariantDTO[];
  collections: { slug: string; title: string }[];
  deliveryNote: string | null;
  priceList: { code: string; name: string; kind: string };
  variantCount: number;
}

export interface CategoryDTO {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  imageUrl: string | null;
  productCount: number;
  children?: CategoryDTO[];
}

export interface CollectionDTO {
  id: string;
  slug: string;
  title: string;
  description: string | null;
  heroImageUrl: string | null;
  productCount: number;
}

export interface Paginated<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export interface FacetValue {
  value: string;
  count: number;
}

export interface ProductListResponse extends Paginated<ProductCardDTO> {
  facets?: {
    categories: FacetValue[];
    availability?: FacetValue[];
  };
}

/* -------------------------------------------------------------------------- */
/* Cart & checkout                                                            */
/* -------------------------------------------------------------------------- */

export interface CartLineDTO {
  id: string;
  variantId: string;
  productId: string;
  productSlug: string;
  productName: string;
  variantName: string;
  sku: string;
  image: ProductImageDTO | null;
  quantity: number;
  unitAmountMinor: number;
  lineTotalMinor: number;
  currency: string;
  availability: AvailabilityDTO;
  /** True when the unit price differs from what was recorded when added. */
  priceChanged: boolean;
  maxQuantity: number | null;
  note: string | null;
}

export interface CartTotalsDTO {
  subtotalMinor: number;
  discountMinor: number;
  shippingMinor: number;
  taxMinor: number;
  totalMinor: number;
  currency: string;
}

export interface CartDTO {
  id: string;
  status: string;
  currency: string;
  priceList: { code: string; name: string; kind: string };
  items: CartLineDTO[];
  itemCount: number;
  totals: CartTotalsDTO;
  couponCode: string | null;
  warnings: string[];
}

export interface DeliveryOptionDTO {
  id: string;
  name: string;
  description: string | null;
  feeMinor: number;
  etaMinDays: number | null;
  etaMaxDays: number | null;
}

export interface CheckoutQuoteDTO {
  cart: CartDTO;
  deliveryOptions: DeliveryOptionDTO[];
  taxMode: string;
  taxRateBps: number;
}

/* -------------------------------------------------------------------------- */
/* Identity                                                                   */
/* -------------------------------------------------------------------------- */

export type UserRole = Role;
export type AccountStatus = 'ACTIVE' | 'SUSPENDED' | 'PENDING_VERIFICATION';

export interface BusinessSummaryDTO {
  id: string;
  name: string;
  slug: string;
  status: 'DRAFT' | 'SUBMITTED' | 'UNDER_REVIEW' | 'APPROVED' | 'REJECTED' | 'SUSPENDED';
  tier: string | null;
  priceListCode: string | null;
  memberRole: 'OWNER' | 'PURCHASER' | 'VIEWER';
}

export interface UserDTO {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  phone: string | null;
  role: Role;
  status: AccountStatus;
  emailVerified: boolean;
  createdAt: string;
  business?: BusinessSummaryDTO | null;
}

export interface AuthSessionDTO {
  user: UserDTO;
  /** Present for native/mobile clients. Web uses httpOnly cookies. */
  accessToken?: string;
  refreshToken?: string;
  expiresIn?: number;
}

export interface AddressDTO {
  id: string;
  label: string | null;
  recipientName: string;
  phone: string;
  line1: string;
  line2: string | null;
  city: string;
  state: string;
  postalCode: string | null;
  country: string;
  type: 'SHIPPING' | 'BILLING';
  isDefault: boolean;
}

/* -------------------------------------------------------------------------- */
/* Orders                                                                     */
/* -------------------------------------------------------------------------- */

export type OrderStatus =
  | 'PENDING_PAYMENT'
  | 'PAID'
  | 'PROCESSING'
  | 'READY_FOR_FULFILMENT'
  | 'SHIPPED'
  | 'DELIVERED'
  | 'CANCELLED'
  | 'REFUNDED';

export type PaymentStatus = 'PENDING' | 'AUTHORIZED' | 'PAID' | 'FAILED' | 'REFUNDED' | 'PARTIALLY_REFUNDED';

export interface OrderItemDTO {
  id: string;
  productSlug: string | null;
  productName: string;
  variantName: string;
  sku: string;
  quantity: number;
  unitAmountMinor: number;
  lineTotalMinor: number;
  imageUrl: string | null;
}

export interface OrderSummaryDTO {
  id: string;
  number: string;
  status: OrderStatus;
  paymentStatus: PaymentStatus;
  currency: string;
  totalMinor: number;
  itemCount: number;
  placedAt: string;
  createdAt: string;
}

export interface PaymentDTO {
  id: string;
  provider: string;
  reference: string;
  status: PaymentStatus;
  amountMinor: number;
  currency: string;
  paidAt: string | null;
  /** Hosted checkout URL when the provider requires a redirect. */
  authorizationUrl?: string | null;
}

export interface ShipmentDTO {
  id: string;
  carrier: string | null;
  trackingNumber: string | null;
  status: string;
  shippedAt: string | null;
  deliveredAt: string | null;
}

export interface InvoiceDTO {
  id: string;
  number: string;
  status: 'DRAFT' | 'ISSUED' | 'PAID' | 'VOID';
  amountMinor: number;
  currency: string;
  issuedAt: string;
  dueAt: string | null;
}

export interface OrderDetailDTO extends OrderSummaryDTO {
  email: string;
  phone: string | null;
  subtotalMinor: number;
  discountMinor: number;
  shippingMinor: number;
  taxMinor: number;
  shippingAddress: Record<string, unknown>;
  billingAddress: Record<string, unknown> | null;
  customerNote: string | null;
  items: OrderItemDTO[];
  payments: PaymentDTO[];
  shipments: ShipmentDTO[];
  invoice: InvoiceDTO | null;
  business: { id: string; name: string } | null;
  timeline: { status: string; at: string; note?: string | null }[];
  paidAt: string | null;
  cancelledAt: string | null;
}

export interface CheckoutRequestDTO {
  email?: string;
  phone: string;
  shippingAddress: {
    recipientName: string;
    line1: string;
    line2?: string;
    city: string;
    state: string;
    postalCode?: string;
    country: string;
  };
  deliveryOptionId: string;
  paymentProvider?: string;
  customerNote?: string;
  saveAddress?: boolean;
}

export interface CheckoutResponseDTO {
  order: OrderDetailDTO;
  payment: PaymentDTO;
  /** Where the browser/app should go next to complete payment. */
  nextAction:
    | { type: 'REDIRECT'; url: string }
    | { type: 'CONFIRM_MOCK'; url: string }
    | { type: 'NONE' };
}

/* -------------------------------------------------------------------------- */
/* Business                                                                   */
/* -------------------------------------------------------------------------- */

export interface BusinessDTO {
  id: string;
  name: string;
  slug: string;
  registrationNumber: string | null;
  taxId: string | null;
  industry: string | null;
  contactEmail: string | null;
  contactPhone: string | null;
  status: BusinessSummaryDTO['status'];
  tier: string | null;
  priceListCode: string | null;
  reviewNote: string | null;
  verifiedAt: string | null;
  createdAt: string;
  members?: { userId: string; email: string; firstName: string; lastName: string; role: string }[];
}

/* -------------------------------------------------------------------------- */
/* AI                                                                         */
/* -------------------------------------------------------------------------- */

export interface AISuggestedAction {
  label: string;
  href: string;
}

export interface AIChatResponseDTO {
  conversationId: string;
  reply: string;
  products: ProductCardDTO[];
  suggestedActions: AISuggestedAction[];
  /** True when the user should be routed to human support (non-AI fallback). */
  handoff: boolean;
  /** Which engine produced the answer. */
  source: 'openai' | 'grounded';
  disclaimer?: string;
}

/* -------------------------------------------------------------------------- */
/* Admin                                                                      */
/* -------------------------------------------------------------------------- */

export interface AdminDashboardDTO {
  revenue: { totalMinor: number; currency: string; orderCount: number; averageOrderMinor: number };
  ordersByStatus: { status: string; count: number }[];
  customers: { total: number; newThisMonth: number; businesses: number; pendingBusinesses: number };
  catalogue: { activeProducts: number; draftProducts: number; lowStockVariants: number; outOfStockVariants: number };
  recentOrders: OrderSummaryDTO[];
  revenueSeries: { date: string; amountMinor: number }[];
  topProducts: { productId: string; name: string; quantity: number; revenueMinor: number }[];
}
