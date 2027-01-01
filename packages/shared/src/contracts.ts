/**
 * Zod request/response validators shared between API validation pipes and
 * client-side forms so both sides enforce identical rules.
 */
import { z } from 'zod';

const trimmed = (min: number, max: number) => z.string().trim().min(min).max(max);
const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .transform((value) => (value ? value : undefined));

export const passwordSchema = z
  .string()
  .min(10, 'Use at least 10 characters')
  .max(128, 'Password is too long')
  .regex(/[a-z]/, 'Include a lowercase letter')
  .regex(/[A-Z]/, 'Include an uppercase letter')
  .regex(/[0-9]/, 'Include a number');

export const registerSchema = z.object({
  email: z.string().trim().toLowerCase().email('Enter a valid email address').max(254),
  password: passwordSchema,
  firstName: trimmed(1, 80),
  lastName: trimmed(1, 80),
  phone: optionalText(30),
  marketingOptIn: z.boolean().optional().default(false),
  acceptTerms: z.literal(true, { errorMap: () => ({ message: 'Please accept the terms to continue' }) }),
});
export type RegisterInput = z.infer<typeof registerSchema>;

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email('Enter a valid email address'),
  password: z.string().min(1, 'Enter your password').max(128),
});
export type LoginInput = z.infer<typeof loginSchema>;

export const updateProfileSchema = z.object({
  firstName: trimmed(1, 80).optional(),
  lastName: trimmed(1, 80).optional(),
  phone: optionalText(30),
});
export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;

export const addressSchema = z.object({
  label: optionalText(40),
  recipientName: trimmed(2, 120),
  phone: trimmed(7, 30),
  line1: trimmed(3, 160),
  line2: optionalText(160),
  city: trimmed(2, 80),
  state: trimmed(2, 80),
  postalCode: optionalText(20),
  country: trimmed(2, 56).default('Nigeria'),
  type: z.enum(['SHIPPING', 'BILLING']).default('SHIPPING'),
  isDefault: z.boolean().optional().default(false),
});
export type AddressInput = z.infer<typeof addressSchema>;

export const cartAddSchema = z.object({
  variantId: z.string().min(1),
  quantity: z.coerce.number().int().min(1).max(99).default(1),
});
export type CartAddInput = z.infer<typeof cartAddSchema>;

export const cartUpdateSchema = z.object({
  quantity: z.coerce.number().int().min(0).max(99),
});

export const cartCouponSchema = z.object({
  code: z.string().trim().min(2).max(40),
});

export const savedItemSchema = z.object({
  productId: z.string().min(1),
});

export const checkoutSchema = z.object({
  email: z.string().trim().toLowerCase().email().optional(),
  phone: trimmed(7, 30),
  shippingAddress: z.object({
    recipientName: trimmed(2, 120),
    line1: trimmed(3, 160),
    line2: optionalText(160),
    city: trimmed(2, 80),
    state: trimmed(2, 80),
    postalCode: optionalText(20),
    country: trimmed(2, 56),
  }),
  deliveryOptionId: z.string().min(1),
  paymentProvider: z.string().trim().min(2).max(30).optional(),
  customerNote: optionalText(500),
  saveAddress: z.boolean().optional().default(false),
  /** Idempotency key generated per checkout attempt to prevent duplicates. */
  idempotencyKey: z.string().trim().min(8).max(80).optional(),
});
export type CheckoutInput = z.infer<typeof checkoutSchema>;

export const businessApplicationSchema = z.object({
  businessName: trimmed(2, 140),
  registrationNumber: optionalText(60),
  taxId: optionalText(60),
  industry: optionalText(80),
  contactEmail: z.string().trim().toLowerCase().email().optional(),
  contactPhone: optionalText(30),
  monthlyVolume: optionalText(40),
  website: optionalText(160),
  notes: optionalText(1000),
});
export type BusinessApplicationInput = z.infer<typeof businessApplicationSchema>;

export const businessReviewSchema = z.object({
  decision: z.enum(['APPROVE', 'REJECT', 'SUSPEND']),
  tier: optionalText(40),
  reviewNote: optionalText(500),
});

export const productQuerySchema = z.object({
  category: z.string().trim().max(80).optional(),
  collection: z.string().trim().max(80).optional(),
  q: z.string().trim().max(120).optional(),
  minPrice: z.coerce.number().int().min(0).optional(),
  maxPrice: z.coerce.number().int().min(0).optional(),
  inStock: z
    .union([z.boolean(), z.string()])
    .optional()
    .transform((v) => v === true || v === 'true' || v === '1'),
  sort: z.enum(['featured', 'newest', 'price_asc', 'price_desc', 'name_asc']).optional().default('featured'),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(48).default(12),
});
export type ProductQueryInput = z.infer<typeof productQuerySchema>;

export const compareQuerySchema = z.object({
  slugs: z
    .string()
    .trim()
    .min(1)
    .transform((value) => value.split(',').map((slug) => slug.trim()).filter(Boolean).slice(0, 4)),
});

export const aiChatSchema = z.object({
  conversationId: z.string().min(1).max(64).optional(),
  message: z.string().trim().min(1, 'Type a message').max(1000),
  /** Optional product the shopper is currently viewing for context. */
  contextProductSlug: z.string().trim().max(120).optional(),
});
export type AIChatInput = z.infer<typeof aiChatSchema>;

export const recommendationQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(12).default(4),
});

/* -------------------------------------------------------------------------- */
/* Admin                                                                      */
/* -------------------------------------------------------------------------- */

export const adminVariantInputSchema = z.object({
  id: z.string().optional(),
  sku: z.string().trim().min(2).max(64),
  name: trimmed(1, 120).default('Default'),
  options: z.record(z.string(), z.string()).optional().default({}),
  priceMinor: z.coerce.number().int().min(0),
  compareAtMinor: z.coerce.number().int().min(0).nullable().optional(),
  businessPriceMinor: z.coerce.number().int().min(0).nullable().optional(),
  businessMinQuantity: z.coerce.number().int().min(1).max(10000).optional().default(1),
  availabilityState: z
    .enum(['IN_STOCK', 'LOW_STOCK', 'BACKORDER', 'PREORDER', 'OUT_OF_STOCK', 'DISCONTINUED'])
    .default('IN_STOCK'),
  sellableQuantity: z.coerce.number().int().min(0).max(1_000_000).default(0),
  policy: z.enum(['TRACK_RESERVATIONS', 'ALLOW_BACKORDER', 'SUPPLIER_CONFIRMATION']).default('TRACK_RESERVATIONS'),
  leadTimeDays: z.coerce.number().int().min(0).max(365).nullable().optional(),
});
export type AdminVariantInput = z.infer<typeof adminVariantInputSchema>;

export const adminProductInputSchema = z.object({
  name: trimmed(2, 140),
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Use lowercase letters, numbers and hyphens')
    .min(2)
    .max(140)
    .optional(),
  tagline: optionalText(160),
  description: trimmed(10, 5000),
  highlights: z.array(z.string().trim().min(1).max(200)).max(10).optional().default([]),
  categoryId: z.string().min(1),
  status: z.enum(['DRAFT', 'ACTIVE', 'ARCHIVED']).default('DRAFT'),
  badge: optionalText(40),
  deliveryNote: optionalText(200),
  attributes: z.record(z.string(), z.string()).optional().default({}),
  /** Public URL paths (served from the web app's /public folder or CDN). */
  media: z
    .array(z.object({ url: trimmed(1, 500), alt: trimmed(1, 160) }))
    .max(8)
    .optional()
    .default([]),
  collectionIds: z.array(z.string()).optional().default([]),
  variants: z.array(adminVariantInputSchema).min(1).max(20),
});
export type AdminProductInput = z.infer<typeof adminProductInputSchema>;

export const adminOrderStatusSchema = z.object({
  status: z.enum([
    'PENDING_PAYMENT',
    'PAID',
    'PROCESSING',
    'READY_FOR_FULFILMENT',
    'SHIPPED',
    'DELIVERED',
    'CANCELLED',
    'REFUNDED',
  ]),
  note: optionalText(300),
});

export const adminAvailabilitySchema = z.object({
  state: z.enum(['IN_STOCK', 'LOW_STOCK', 'BACKORDER', 'PREORDER', 'OUT_OF_STOCK', 'DISCONTINUED']),
  sellableQuantity: z.coerce.number().int().min(0).max(1_000_000),
  policy: z.enum(['TRACK_RESERVATIONS', 'ALLOW_BACKORDER', 'SUPPLIER_CONFIRMATION']),
  leadTimeDays: z.coerce.number().int().min(0).max(365).nullable().optional(),
});

export const adminPricingSchema = z.object({
  priceListId: z.string().min(1),
  prices: z
    .array(
      z.object({
        variantId: z.string().min(1),
        minQuantity: z.coerce.number().int().min(1).max(10000),
        amountMinor: z.coerce.number().int().min(0),
      }),
    )
    .min(1),
});

export const adminSettingsSchema = z.object({
  taxMode: z.enum(['NONE', 'EXCLUSIVE']).optional(),
  taxRateBps: z.coerce.number().int().min(0).max(5000).optional(),
  defaultInventoryPolicy: z
    .enum(['TRACK_RESERVATIONS', 'ALLOW_BACKORDER', 'SUPPLIER_CONFIRMATION'])
    .optional(),
  lowStockThreshold: z.coerce.number().int().min(0).max(1000).optional(),
});

export const newsletterSchema = z.object({
  email: z.string().trim().toLowerCase().email().max(254),
  consent: z.boolean().optional().default(true),
});

export const consentSchema = z.object({
  purpose: z.enum(['marketing_email', 'analytics', 'ai_personalisation']),
  choice: z.enum(['GRANTED', 'DENIED', 'WITHDRAWN']),
  noticeVersion: z.string().trim().max(20).default('v1'),
  sourceContext: z.string().trim().max(80).optional(),
});

export const contactMessageSchema = z.object({
  name: trimmed(2, 120),
  email: z.string().trim().toLowerCase().email(),
  subject: trimmed(2, 140),
  message: trimmed(10, 2000),
});

export const pushTokenSchema = z.object({
  token: z.string().trim().min(8).max(255),
  platform: z.enum(['ios', 'android', 'web']),
});

/** Flatten a ZodError into a { field: message } map for API responses. */
export function zodFieldErrors(error: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of error.issues) {
    const path = issue.path.join('.') || '_';
    if (!out[path]) out[path] = issue.message;
  }
  return out;
}
