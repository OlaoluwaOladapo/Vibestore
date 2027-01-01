import type {
  AddressDTO,
  AddressInput,
  AdminDashboardDTO,
  AdminProductInput,
  AIChatInput,
  AIChatResponseDTO,
  AuthSessionDTO,
  BusinessApplicationInput,
  BusinessDTO,
  CartDTO,
  CategoryDTO,
  CheckoutInput,
  CheckoutQuoteDTO,
  CheckoutResponseDTO,
  CollectionDTO,
  LoginInput,
  OrderDetailDTO,
  OrderSummaryDTO,
  PaymentDTO,
  ProductCardDTO,
  ProductDetailDTO,
  ProductListResponse,
  ProductQueryInput,
  RegisterInput,
  UpdateProfileInput,
  UserDTO,
} from '@vibestore/shared';
import { createHttpClient, type ApiClientOptions } from './http';

export interface AdminProductVariant {
  id: string;
  sku: string;
  name: string;
  options: Record<string, string>;
  priceMinor: number;
  compareAtMinor: number | null;
  businessPriceMinor: number | null;
  businessMinQuantity: number | null;
  availabilityState: string;
  sellableQuantity: number;
  policy: string;
  leadTimeDays: number | null;
  isActive: boolean;
}

export interface AdminProduct {
  id: string;
  name: string;
  slug: string;
  tagline: string | null;
  description: string;
  status: string;
  badge: string | null;
  featured: boolean;
  deliveryNote?: string | null;
  highlights?: string[];
  attributes?: Record<string, string>;
  media?: { url: string; alt: string }[];
  categoryId: string;
  categoryName: string;
  categorySlug: string;
  imageUrl: string | null;
  collectionIds: string[];
  totalQuantity: number;
  variants: AdminProductVariant[];
  updatedAt: string;
}

export interface AdminOrderRow extends OrderSummaryDTO {
  customerEmail: string;
  customerName: string | null;
  businessName: string | null;
}

export interface AdminCustomer {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  phone: string | null;
  role: string;
  status: string;
  emailVerified: boolean;
  createdAt: string;
  lastLoginAt: string | null;
  orderCount: number;
  totalSpentMinor: number;
  currency: string;
  businessName: string | null;
  businessStatus: string | null;
}

export interface AdminPriceListRow {
  id: string;
  variantId: string;
  sku: string;
  productName: string;
  productSlug: string;
  variantName: string;
  minQuantity: number;
  amountMinor: number;
  compareAtMinor: number | null;
}

export interface AdminPriceList {
  id: string;
  code: string;
  name: string;
  kind: string;
  currency: string;
  isActive: boolean;
  isDefault: boolean;
  prices: AdminPriceListRow[];
}

export interface AdminAuditRow {
  id: string;
  actorId: string | null;
  actorRole: string | null;
  action: string;
  entityType: string | null;
  entityId: string | null;
  metadata: unknown;
  ip: string | null;
  createdAt: string;
}

export interface AdminList<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export interface StoreSettings {
  taxMode: 'NONE' | 'EXCLUSIVE';
  taxRateBps: number;
  defaultInventoryPolicy: string;
  lowStockThreshold: number;
  updatedAt?: string | null;
  updatedBy?: string | null;
}

export interface PaymentStatusResponse {
  payment: PaymentDTO;
  orderNumber: string;
  orderStatus: string;
}

export function createApiClient(options: ApiClientOptions) {
  const http = createHttpClient(options);
  const { request } = http;

  return {
    http,

    /* ------------------------------- catalogue ------------------------------ */
    catalogue: {
      products: (query?: Partial<ProductQueryInput>) => request<ProductListResponse>('/products', { query: query as Record<string, string | number | boolean | undefined> }),
      product: (slug: string) => request<ProductDetailDTO>(`/products/${encodeURIComponent(slug)}`),
      related: (slug: string, limit = 4) => request<ProductCardDTO[]>(`/products/${encodeURIComponent(slug)}/related`, { query: { limit } }),
      compare: (slugs: string[]) => request<ProductDetailDTO[]>('/products/compare', { query: { slugs: slugs.join(',') } }),
      search: (query: Partial<ProductQueryInput> & { q: string }) => request<ProductListResponse>('/search', { query: query as Record<string, string | number | boolean | undefined> }),
      categories: () => request<CategoryDTO[]>('/categories'),
      category: (slug: string) => request<CategoryDTO>(`/categories/${encodeURIComponent(slug)}`),
      collections: () => request<CollectionDTO[]>('/collections'),
      collection: (slug: string) => request<CollectionDTO>(`/collections/${encodeURIComponent(slug)}`),
    },

    /* ---------------------------------- cart -------------------------------- */
    cart: {
      get: () => request<CartDTO>('/cart'),
      add: (variantId: string, quantity = 1) => request<CartDTO>('/cart/items', { method: 'POST', body: { variantId, quantity } }),
      update: (itemId: string, quantity: number) => request<CartDTO>(`/cart/items/${encodeURIComponent(itemId)}`, { method: 'PATCH', body: { quantity } }),
      remove: (itemId: string) => request<CartDTO>(`/cart/items/${encodeURIComponent(itemId)}`, { method: 'DELETE' }),
      clear: () => request<CartDTO>('/cart', { method: 'DELETE' }),
      applyCoupon: (code: string) => request<CartDTO>('/cart/coupon', { method: 'POST', body: { code } }),
      removeCoupon: () => request<CartDTO>('/cart/coupon', { method: 'DELETE' }),
    },

    /* -------------------------------- checkout ------------------------------ */
    checkout: {
      quote: () => request<CheckoutQuoteDTO>('/checkout/quote'),
      place: (input: CheckoutInput) => request<CheckoutResponseDTO>('/checkout', { method: 'POST', body: input }),
    },

    /* --------------------------------- orders ------------------------------- */
    orders: {
      list: () => request<OrderSummaryDTO[]>('/orders'),
      get: (number: string) => request<OrderDetailDTO>(`/orders/${encodeURIComponent(number)}`),
      cancel: (number: string) => request<OrderDetailDTO>(`/orders/${encodeURIComponent(number)}/cancel`, { method: 'POST' }),
      pay: (number: string) => request<CheckoutResponseDTO>(`/orders/${encodeURIComponent(number)}/pay`, { method: 'POST' }),
    },

    /* -------------------------------- payments ------------------------------ */
    payments: {
      providers: () => request<{ providers: { key: string; label: string }[] }>('/payments/providers'),
      completeMock: (reference: string, outcome: 'success' | 'cancel' = 'success') =>
        request<PaymentDTO>(`/payments/mock/${encodeURIComponent(reference)}/complete`, { method: 'POST', body: { outcome } }),
      status: (reference: string) => request<PaymentStatusResponse>(`/payments/${encodeURIComponent(reference)}/status`),
    },

    /* ---------------------------------- auth -------------------------------- */
    auth: {
      register: (input: RegisterInput) => request<AuthSessionDTO>('/auth/register', { method: 'POST', body: input }),
      login: (input: LoginInput) => request<AuthSessionDTO>('/auth/login', { method: 'POST', body: input }),
      logout: () => request<{ success: boolean }>('/auth/logout', { method: 'POST' }),
      me: () => request<UserDTO>('/auth/me'),
      updateProfile: (input: UpdateProfileInput) => request<UserDTO>('/auth/me', { method: 'PATCH', body: input }),
      changePassword: (currentPassword: string, newPassword: string) =>
        request<{ success: boolean }>('/auth/change-password', { method: 'POST', body: { currentPassword, newPassword } }),
      forgotPassword: (email: string) => request<{ success: boolean }>('/auth/forgot-password', { method: 'POST', body: { email } }),
      resetPassword: (token: string, password: string) => request<{ success: boolean }>('/auth/reset-password', { method: 'POST', body: { token, password } }),
      verifyEmail: (token: string) => request<{ success: boolean }>('/auth/verify-email', { method: 'POST', body: { token } }),
      deleteAccount: (password: string) => request<{ success: boolean }>('/auth/me', { method: 'DELETE', body: { password } }),
    },

    /* --------------------------------- account ------------------------------ */
    account: {
      addresses: () => request<AddressDTO[]>('/account/addresses'),
      createAddress: (input: AddressInput) => request<AddressDTO>('/account/addresses', { method: 'POST', body: input }),
      updateAddress: (id: string, input: Partial<AddressInput>) => request<AddressDTO>(`/account/addresses/${encodeURIComponent(id)}`, { method: 'PATCH', body: input }),
      removeAddress: (id: string) => request<{ success: boolean }>(`/account/addresses/${encodeURIComponent(id)}`, { method: 'DELETE' }),
      saved: () => request<ProductCardDTO[]>('/account/saved'),
      addSaved: (productId: string) => request<ProductCardDTO[]>('/account/saved', { method: 'POST', body: { productId } }),
      removeSaved: (productId: string) => request<ProductCardDTO[]>(`/account/saved/${encodeURIComponent(productId)}`, { method: 'DELETE' }),
      consents: () => request<{ purpose: string; choice: string; noticeVersion: string; createdAt: string }[]>('/account/consents'),
    },

    /* -------------------------------- business ------------------------------ */
    business: {
      apply: (input: BusinessApplicationInput) => request<BusinessDTO>('/business/apply', { method: 'POST', body: input }),
      me: () => request<BusinessDTO | null>('/business/me'),
      orders: () => request<OrderSummaryDTO[]>('/business/orders'),
      invoices: () => request<{ id: string; number: string; status: string; amountMinor: number; currency: string; issuedAt: string }[]>('/business/invoices'),
    },

    /* ----------------------------------- ai --------------------------------- */
    ai: {
      status: () => request<{ provider: string; active: string; model: string | null }>('/ai/status'),
      chat: (input: AIChatInput) => request<AIChatResponseDTO>('/ai/chat', { method: 'POST', body: input }),
      conversations: () => request<{ id: string; title: string | null; updatedAt: string; messages: { role: string; content: string; createdAt: string }[] }[]>('/ai/conversations'),
    },

    /* --------------------------------- admin -------------------------------- */
    admin: {
      dashboard: () => request<AdminDashboardDTO>('/admin/dashboard'),
      products: () => request<AdminProduct[]>('/admin/products'),
      product: (id: string) => request<AdminProduct>(`/admin/products/${encodeURIComponent(id)}`),
      createProduct: (input: AdminProductInput) => request<AdminProduct>('/admin/products', { method: 'POST', body: input }),
      updateProduct: (id: string, input: AdminProductInput) => request<AdminProduct>(`/admin/products/${encodeURIComponent(id)}`, { method: 'PATCH', body: input }),
      archiveProduct: (id: string) => request<AdminProduct>(`/admin/products/${encodeURIComponent(id)}`, { method: 'DELETE' }),
      categories: () => request<{ id: string; slug: string; name: string; isActive: boolean; productCount: number }[]>('/admin/categories'),
      collections: () => request<{ id: string; slug: string; title: string }[]>('/admin/collections'),
      priceLists: () => request<AdminPriceList[]>('/admin/price-lists'),
      upsertPrices: (input: { priceListId: string; prices: { variantId: string; minQuantity: number; amountMinor: number }[] }) =>
        request<AdminPriceList[]>('/admin/pricing', { method: 'POST', body: input }),
      updateAvailability: (variantId: string, input: { state: string; sellableQuantity: number; policy: string; leadTimeDays?: number | null }) =>
        request<{ variantId: string; state: string; sellableQuantity: number; policy: string; leadTimeDays: number | null }>(`/admin/variants/${encodeURIComponent(variantId)}/availability`, { method: 'PATCH', body: input }),
      orders: (query: { status?: string; q?: string; page?: number; pageSize?: number } = {}) => request<AdminList<AdminOrderRow>>('/admin/orders', { query }),
      order: (id: string) => request<OrderDetailDTO>(`/admin/orders/${encodeURIComponent(id)}`),
      updateOrderStatus: (id: string, status: string, note?: string) =>
        request<OrderDetailDTO>(`/admin/orders/${encodeURIComponent(id)}/status`, { method: 'PATCH', body: { status, note } }),
      customers: (query: { q?: string; page?: number; pageSize?: number } = {}) => request<AdminList<AdminCustomer>>('/admin/customers', { query }),
      setCustomerStatus: (id: string, status: 'ACTIVE' | 'SUSPENDED') =>
        request<{ id: string; status: string }>(`/admin/customers/${encodeURIComponent(id)}/status`, { method: 'PATCH', body: { status } }),
      businesses: () => request<BusinessDTO[]>('/admin/businesses'),
      reviewBusiness: (id: string, input: { decision: 'APPROVE' | 'REJECT' | 'SUSPEND'; tier?: string; reviewNote?: string }) =>
        request<BusinessDTO>(`/admin/businesses/${encodeURIComponent(id)}/review`, { method: 'POST', body: input }),
      auditLog: (query: { action?: string; page?: number; pageSize?: number } = {}) => request<AdminList<AdminAuditRow>>('/admin/audit-log', { query }),
      settings: () => request<StoreSettings>('/admin/settings'),
      updateSettings: (input: Partial<StoreSettings>) => request<StoreSettings>('/admin/settings', { method: 'PATCH', body: input }),
      promotions: () =>
        request<
          {
            id: string;
            code: string;
            description: string;
            type: string;
            value: number;
            minSubtotalMinor: number | null;
            maxDiscountMinor: number | null;
            usageLimit: number | null;
            usedCount: number;
            isActive: boolean;
            startsAt: string | null;
            endsAt: string | null;
          }[]
        >('/admin/promotions'),
      deliveryOptions: () => request<{ id: string; name: string; description: string | null; feeMinor: number; freeOverMinor: number | null; etaMinDays: number | null; etaMaxDays: number | null; isActive: boolean }[]>('/admin/delivery-options'),
    },
  };
}

export type ApiClient = ReturnType<typeof createApiClient>;
