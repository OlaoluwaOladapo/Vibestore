#!/usr/bin/env node
/**
 * End-to-end smoke test against a running API (default http://localhost:4000/api).
 * Exercises the real database: catalogue → cart → promo → checkout → mock payment
 * → AI assistant → sign-in → account → admin dashboard.
 *
 * Usage: node scripts/smoke-api.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// Load the root .env so local smoke runs can use the same SEED_DEMO_PASSWORD as the seed.
const rootEnv = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '.env');
if (fs.existsSync(rootEnv)) {
  for (const line of fs.readFileSync(rootEnv, 'utf8').split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eq = trimmed.indexOf('=');
    if (eq === -1) continue;
    const key = trimmed.slice(0, eq).trim();
    let value = trimmed.slice(eq + 1).trim();
    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
      value = value.slice(1, -1);
    }
    if (!(key in process.env)) process.env[key] = value;
  }
}

const DEMO_PASSWORD = process.env.SEED_DEMO_PASSWORD;
if (!DEMO_PASSWORD) {
  throw new Error('SEED_DEMO_PASSWORD must be set to the password used when seeding demo accounts.');
}

const BASE = process.env.SMOKE_API_URL ?? 'http://localhost:4000/api';

class Jar {
  constructor() {
    this.cookies = new Map();
  }
  absorb(response) {
    const raw = response.headers.getSetCookie?.() ?? [];
    for (const cookie of raw) {
      const [pair] = cookie.split(';');
      const index = pair.indexOf('=');
      if (index > 0) this.cookies.set(pair.slice(0, index), pair.slice(index + 1));
    }
  }
  header() {
    return Array.from(this.cookies.entries())
      .map(([key, value]) => `${key}=${value}`)
      .join('; ');
  }
}

const jar = new Jar();
const adminJar = new Jar();
const customerJar = new Jar();
let failures = 0;

async function call(method, path, { body, useJar = jar, headers = {}, expect = 200 } = {}) {
  const response = await fetch(`${BASE}${path}`, {
    method,
    headers: {
      ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      ...(useJar && useJar.header() ? { Cookie: useJar.header() } : {}),
      ...headers,
    },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  useJar?.absorb(response);
  const text = await response.text();
  let data;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = text;
  }
  const expected = Array.isArray(expect) ? expect : [expect];
  if (!expected.includes(response.status)) {
    failures += 1;
    console.error(`  ✗ ${method} ${path} → ${response.status} (expected ${expected.join('/')})`);
    console.error('    ', JSON.stringify(data).slice(0, 500));
    throw new Error(`${method} ${path} failed`);
  }
  console.log(`  ✓ ${method} ${path} → ${response.status}`);
  return data;
}

function check(condition, label) {
  if (!condition) {
    failures += 1;
    console.error(`  ✗ ${label}`);
  } else {
    console.log(`  ✓ ${label}`);
  }
}

async function main() {
  console.log(`Smoke testing ${BASE}\n`);

  console.log('Health & catalogue');
  const health = await call('GET', '/health');
  check(health.status === 'ok' && health.database === 'up', 'database reachable');
  const list = await call('GET', '/products?pageSize=12');
  check(list.items.length === 10 && list.total === 10, '10 demo T-shirt designs returned');
  const page = await call('GET', '/products?category=graphic-tees&sort=price_asc');
  check(
    page.items.length === 2 &&
      page.items.every((item) => item.category.slug === 'graphic-tees') &&
      page.items[0].price.amountMinor <= page.items[1].price.amountMinor,
    'category filter + price sort',
  );
  const searched = await call('GET', '/search?q=good%20ideas');
  check(searched.items.some((item) => item.slug === 'good-ideas-club'), 'keyword search finds the Good Ideas Club Tee');
  const outOfStock = list.items.find((item) => item.slug === 'tiny-details');
  check(outOfStock && outOfStock.availability.purchasable === false, 'sold-out tee is not purchasable');
  const tee = await call('GET', '/products/good-ideas-club');
  check(
    tee.variants.length === 5 && tee.price.amountMinor === 1850000 && tee.variants.every((v) => v.options.Size),
    'product detail priced at ₦18,500 with S–XXL size variants',
  );
  const categories = await call('GET', '/categories');
  check(categories.length === 5, '5 categories');
  const collections = await call('GET', '/collections');
  check(collections.length === 4, '4 collections');
  const related = await call('GET', '/products/good-ideas-club/related?limit=4');
  check(Array.isArray(related) && related.every((card) => card.slug !== 'good-ideas-club'), 'related products exclude the product itself');

  console.log('\nCart (guest)');
  const variant = tee.variants.find((v) => v.availability.purchasable) ?? tee.variants[0];
  const soldOut = await call('GET', '/products/tiny-details');
  const soldOutVariant = soldOut.variants[0];
  await call('POST', '/cart/items', { body: { variantId: soldOutVariant.id, quantity: 1 }, expect: 409 });
  check(true, 'out-of-stock variant rejected with 409');
  // Three tees clears the ₦50,000 minimum for the VIBE10 promo.
  const cart = await call('POST', '/cart/items', { body: { variantId: variant.id, quantity: 3 } });
  check(cart.items.length === 1 && cart.totals.subtotalMinor === variant.price.amountMinor * 3, 'cart line priced from live catalogue');
  const coupons = await call('POST', '/cart/coupon', { body: { code: 'VIBE10' } });
  check(coupons.totals.discountMinor === Math.round(coupons.totals.subtotalMinor * 0.1), 'VIBE10 applies 10% discount');
  await call('POST', '/cart/coupon', { body: { code: 'NOPE' }, expect: 400 });
  check(true, 'invalid coupon rejected');

  console.log('\nCheckout & payment (mock provider)');
  const quote = await call('GET', '/checkout/quote');
  check(quote.deliveryOptions.length >= 1 && quote.taxMode === 'NONE', 'quote returns delivery options and tax disabled');
  const idempotencyKey = `smoke-${Date.now()}`;
  const orderBody = {
    email: 'guest@example.com',
    phone: '+2348012345678',
    shippingAddress: { recipientName: 'Guest Shopper', line1: '12 Adeola Odeku Street', city: 'Lagos', state: 'Lagos', country: 'Nigeria' },
    deliveryOptionId: quote.deliveryOptions[0].id,
    paymentProvider: 'mock',
    idempotencyKey,
  };
  const placed = await call('POST', '/checkout', { body: orderBody });
  check(placed.order.status === 'PENDING_PAYMENT' && placed.payment.provider === 'MOCK', 'order placed awaiting payment');
  check(placed.nextAction.type === 'CONFIRM_MOCK' && Boolean(placed.payment.authorizationUrl), 'mock confirmation URL returned');
  const replay = await call('POST', '/checkout', { body: { ...orderBody, idempotencyKey } });
  check(replay.order.number === placed.order.number, 'idempotent checkout returns the same order');
  const reference = placed.payment.reference;
  const completed = await call('POST', `/payments/mock/${reference}/complete`, { body: { outcome: 'success' } });
  check(completed.status === 'PAID', 'mock payment completes');
  const status = await call('GET', `/payments/${reference}/status`);
  check(status.payment.status === 'PAID' && status.orderStatus === 'PAID', 'order reflects paid status');

  console.log('\nAI assistant (grounded)');
  const aiStatus = await call('GET', '/ai/status');
  check(aiStatus.provider === 'grounded', 'grounded engine active');
  const aiGift = await call('POST', '/ai/chat', { body: { message: 'Gift ideas under ₦50,000' } });
  check(aiGift.reply.includes('•') && aiGift.products.length >= 1 && aiGift.products.every((p) => p.price.amountMinor <= 5000000), 'budget query returns grounded products under budget');
  check(aiGift.source === 'grounded' && Boolean(aiGift.disclaimer), 'response carries source + disclaimer');
  const aiOrder = await call('POST', '/ai/chat', { body: { message: 'Where is my order?' } });
  check(/signed in/i.test(aiOrder.reply), 'guest order lookup requires sign-in');
  const aiHuman = await call('POST', '/ai/chat', { body: { message: 'I want a refund and want to speak to a human' } });
  check(aiHuman.handoff === true && aiHuman.suggestedActions.some((a) => a.href === '/contact'), 'refund request hands off to human support');
  const aiContinue = await call('POST', '/ai/chat', { body: { conversationId: aiGift.conversationId, message: 'Show me the cheapest in stock option' } });
  check(aiContinue.conversationId === aiGift.conversationId, 'conversation continuity preserved');
  const aiStock = await call('POST', '/ai/chat', { body: { message: 'Show me a tee under ₦20,000 that is in stock' } });
  check(
    aiStock.products.length >= 1 &&
      aiStock.products.every((p) => p.availability.purchasable && p.price.amountMinor <= 2000000),
    'in-stock + budget intent returns only grounded, purchasable tees',
  );
  const aiLongSleeve = await call('POST', '/ai/chat', { body: { message: 'Long-sleeve tees for a slow weekend' } });
  check(
    aiLongSleeve.products.length >= 1 && aiLongSleeve.products.every((p) => p.category.slug === 'long-sleeve-tees'),
    'category intent (long-sleeve tees) stays inside the live category',
  );

  console.log('\nAccounts & auth');
  await call('GET', '/orders', { expect: 401 });
  check(true, 'orders require authentication');
  const adminLogin = await call('POST', '/auth/login', { body: { email: 'admin@vibestore.local', password: DEMO_PASSWORD }, useJar: adminJar });
  check(adminLogin.user.role === 'SUPER_ADMIN' && !adminLogin.accessToken, 'web login uses httpOnly cookies (no token in body)');
  const me = await call('GET', '/auth/me', { useJar: adminJar });
  check(me.email === 'admin@vibestore.local', 'session cookie authenticates /auth/me');
  // Capture the tee variant's live availability so the smoke purchase can be
  // restored at the end and repeated runs never deplete demo stock.
  const adminProductsBefore = await call('GET', '/admin/products', { useJar: adminJar });
  const smokeVariantBefore = adminProductsBefore
    .find((product) => product.slug === 'good-ideas-club')
    ?.variants.find((candidate) => candidate.id === variant.id);
  const initialAvailability = smokeVariantBefore
    ? {
        state: smokeVariantBefore.availabilityState,
        sellableQuantity: smokeVariantBefore.sellableQuantity,
        policy: smokeVariantBefore.policy,
        leadTimeDays: smokeVariantBefore.leadTimeDays ?? null,
      }
    : null;
  const customerLogin = await call('POST', '/auth/login', { body: { email: 'customer@vibestore.local', password: DEMO_PASSWORD }, useJar: customerJar });
  check(customerLogin.user.role === 'CUSTOMER', 'customer login');
  const emptyOrders = await call('GET', '/orders', { useJar: customerJar });
  check(Array.isArray(emptyOrders), 'customer order list loads');
  await call('GET', '/admin/dashboard', { useJar: customerJar, expect: 403 });
  check(true, 'customer blocked from admin (403)');
  const nativeLogin = await call('POST', '/auth/login', {
    body: { email: 'customer@vibestore.local', password: DEMO_PASSWORD },
    useJar: new Jar(),
    headers: { 'x-client-platform': 'ios' },
  });
  check(Boolean(nativeLogin.accessToken && nativeLogin.refreshToken), 'native login returns bearer tokens');

  console.log('\nBusiness pricing');
  const buyerJar = new Jar();
  await call('POST', '/auth/login', { body: { email: 'buyer@vibestore.local', password: DEMO_PASSWORD }, useJar: buyerJar });
  const buyerProduct = await call('GET', '/products/main-character', { useJar: buyerJar });
  check(buyerProduct.priceList.kind === 'BUSINESS', 'approved business sees business price list');
  // Buyer carts persist between runs; start from an empty cart so the quantity-break check is deterministic.
  await call('DELETE', '/cart', { useJar: buyerJar });
  const bulkVariant = buyerProduct.variants.find((candidate) => candidate.options.Size === 'M') ?? buyerProduct.variants[0];
  const buyerCart = await call('POST', '/cart/items', { body: { variantId: bulkVariant.id, quantity: 10 }, useJar: buyerJar });
  check(buyerCart.priceList.kind === 'BUSINESS' && buyerCart.items[0].priceChanged === true, 'business price applies to cart at quantity');
  const business = await call('GET', '/business/me', { useJar: buyerJar });
  check(business && business.status === 'APPROVED', 'business profile returned');

  console.log('\nAdmin');
  const dashboard = await call('GET', '/admin/dashboard', { useJar: adminJar });
  check(dashboard.revenue.orderCount >= 1 && dashboard.revenue.totalMinor > 0, 'dashboard reflects paid order revenue');
  check(dashboard.recentOrders.some((order) => order.number === placed.order.number), 'recent orders include the smoke order');
  const adminOrders = await call('GET', '/admin/orders?q=' + encodeURIComponent(placed.order.number), { useJar: adminJar });
  check(adminOrders.total === 1 && adminOrders.items[0].number === placed.order.number, 'admin order search');
  const adminOrder = await call('GET', `/admin/orders/${placed.order.id}`, { useJar: adminJar });
  check(adminOrder.items.length === 1, 'admin order detail');
  await call('PATCH', `/admin/orders/${placed.order.id}/status`, { body: { status: 'SHIPPED', note: 'Smoke test dispatch' }, useJar: adminJar });
  check(true, 'paid order marked shipped');
  const adminProducts = await call('GET', '/admin/products', { useJar: adminJar });
  check(adminProducts.length === 10 && adminProducts.every((p) => p.status === 'ACTIVE'), 'admin product list (10 active tees)');
  const priceLists = await call('GET', '/admin/price-lists', { useJar: adminJar });
  check(priceLists.some((l) => l.kind === 'BUSINESS') && priceLists.some((l) => l.kind === 'RETAIL'), 'price lists exposed');
  const businesses = await call('GET', '/admin/businesses', { useJar: adminJar });
  check(businesses.some((b) => b.status === 'APPROVED') && businesses.some((b) => b.status === 'SUBMITTED' || b.status === 'UNDER_REVIEW'), 'business applications listed');
  const audit = await call('GET', '/admin/audit-log', { useJar: adminJar });
  check(audit.total > 0, 'audit trail written');
  const settings = await call('GET', '/admin/settings', { useJar: adminJar });
  check(settings.taxMode === 'NONE', 'tax remains disabled by default');

  // Put back the 3 units the smoke order reserved so demo stock stays stable.
  if (initialAvailability && initialAvailability.policy === 'TRACK_RESERVATIONS' && initialAvailability.sellableQuantity >= 0) {
    const restored = await call('PATCH', `/admin/variants/${variant.id}/availability`, {
      body: { ...initialAvailability, sellableQuantity: initialAvailability.sellableQuantity + 3 },
      useJar: adminJar,
    });
    check(restored.sellableQuantity === initialAvailability.sellableQuantity + 3, 'smoke order stock restored for repeat runs');
  }

  console.log(`\n${failures === 0 ? '✔ All smoke checks passed.' : `✖ ${failures} check(s) failed.`}`);
  process.exit(failures === 0 ? 0 : 1);
}

main().catch((error) => {
  console.error('\nSmoke run aborted:', error.message);
  process.exit(1);
});
