/**
 * Idempotent database seed.
 *
 * Creates price lists, store settings, demo accounts, the demo catalogue,
 * delivery options, a sample promotion and an approved business account.
 *
 * Run: npm run db:seed  (from repo root, with DATABASE_URL configured)
 */
import { hash } from '@node-rs/argon2';
import { randomBytes } from 'node:crypto';
import { PrismaClient, type Prisma } from '../generated/client';
import {
  seedCategories,
  seedCollections,
  seedDeliveryOptions,
  seedProducts,
  seedSettings,
} from './seed-data';

const prisma = new PrismaClient();

const DEMO_PASSWORD_HASH_OPTIONS = { memoryCost: 19456, timeCost: 2, parallelism: 1 } as const;

const isProduction = process.env.NODE_ENV === 'production';

// Demo accounts are for local evaluation only. In production they are skipped
// unless explicitly opted in with SEED_DEMO_ACCOUNTS=true, and a strong
// SEED_DEMO_PASSWORD is required either way.
function demoAccountsEnabled(): boolean {
  return !isProduction || process.env.SEED_DEMO_ACCOUNTS === 'true';
}

function resolveDemoPassword(): { password: string; generated: boolean } {
  const configured = process.env.SEED_DEMO_PASSWORD?.trim();
  if (configured) {
    if (configured.length < 10) {
      throw new Error('SEED_DEMO_PASSWORD must be at least 10 characters long.');
    }
    return { password: configured, generated: false };
  }
  if (isProduction) {
    throw new Error('SEED_DEMO_PASSWORD is required when seeding demo accounts in production.');
  }
  return { password: randomBytes(18).toString('base64url'), generated: true };
}

// The demo catalogue pivoted from home goods to T-shirt designs. When the seed
// runs against an existing dev database, these old demo rows are removed
// (categories hidden, collections and demo products deleted). Historic order
// lines keep their name/price snapshots, so past orders still render. Products
// created by admins under other slugs are never touched.
const LEGACY_DEMO_PRODUCTS = [
  'halo-desk-lamp',
  'terra-pour-over',
  'cloud-throw',
  'lumen-speaker',
  'echo-earbuds',
  'meridian-tote',
  'slate-backpack',
  'ember-candle',
  'solstice-diffuser',
  'form-watch',
];
const LEGACY_DEMO_CATEGORIES = ['home-living', 'tech-audio', 'bags-carry', 'wellness-scent', 'accessories'];
const LEGACY_DEMO_COLLECTIONS = ['the-desk-edit', 'evening-ritual', 'everyday-carry'];

async function upsertSetting(key: string, value: unknown) {
  await prisma.storeSetting.upsert({
    where: { key },
    create: { key, value: value as Prisma.InputJsonValue },
    update: { value: value as Prisma.InputJsonValue },
  });
}

interface DemoSeedResult {
  users: Record<string, { id: string; email: string }>;
  password: string | null;
  passwordGenerated: boolean;
}

async function seedUsers(): Promise<DemoSeedResult> {
  const users: Record<string, { id: string; email: string }> = {};
  if (!demoAccountsEnabled()) return { users, password: null, passwordGenerated: false };

  const { password, generated } = resolveDemoPassword();
  const accounts: { email: string; firstName: string; lastName: string; role: 'SUPER_ADMIN' | 'ADMIN' | 'SUPPORT' | 'CUSTOMER' | 'BUSINESS_ADMIN' }[] = [
    { email: 'admin@vibestore.local', firstName: 'Ada', lastName: 'Okafor', role: 'SUPER_ADMIN' },
    { email: 'ops@vibestore.local', firstName: 'Tunde', lastName: 'Bello', role: 'ADMIN' },
    { email: 'support@vibestore.local', firstName: 'Zainab', lastName: 'Musa', role: 'SUPPORT' },
    { email: 'customer@vibestore.local', firstName: 'Chidi', lastName: 'Eze', role: 'CUSTOMER' },
    { email: 'buyer@vibestore.local', firstName: 'Kemi', lastName: 'Adeyemi', role: 'BUSINESS_ADMIN' },
  ];

  for (const account of accounts) {
    const passwordHash = await hash(password, DEMO_PASSWORD_HASH_OPTIONS);
    const user = await prisma.user.upsert({
      where: { email: account.email },
      create: {
        email: account.email,
        passwordHash,
        firstName: account.firstName,
        lastName: account.lastName,
        role: account.role,
        emailVerifiedAt: new Date(),
      },
      update: { role: account.role, passwordHash },
      select: { id: true, email: true },
    });
    users[account.email] = user;
  }
  return { users, password, passwordGenerated: generated };
}

async function seedBusiness(buyerUserId: string, demoPassword: string) {
  const priceList = await prisma.priceList.findUniqueOrThrow({ where: { code: 'BUSINESS_STANDARD' } });
  const business = await prisma.business.upsert({
    where: { slug: 'lagos-creative-studio' },
    create: {
      name: 'Lagos Creative Studio Ltd',
      slug: 'lagos-creative-studio',
      ownerId: buyerUserId,
      registrationNumber: 'RC-DEMO-000000',
      industry: 'Design & Advertising',
      contactEmail: 'buyer@vibestore.local',
      status: 'APPROVED',
      tier: 'STANDARD',
      priceListId: priceList.id,
      verifiedAt: new Date(),
    },
    update: { status: 'APPROVED', priceListId: priceList.id },
  });

  await prisma.businessMember.upsert({
    where: { businessId_userId: { businessId: business.id, userId: buyerUserId } },
    create: { businessId: business.id, userId: buyerUserId, role: 'OWNER' },
    update: { role: 'OWNER' },
  });

  // A second application left pending so the admin review queue is testable.
  const applicant = await prisma.user.upsert({
    where: { email: 'studio@vibestore.local' },
    create: {
      email: 'studio@vibestore.local',
      passwordHash: await hash(demoPassword, DEMO_PASSWORD_HASH_OPTIONS),
      firstName: 'Ife',
      lastName: 'Adebayo',
      role: 'CUSTOMER',
      emailVerifiedAt: new Date(),
    },
    update: { passwordHash: await hash(demoPassword, DEMO_PASSWORD_HASH_OPTIONS) },
    select: { id: true },
  });

  const pending = await prisma.business.upsert({
    where: { slug: 'northwind-interiors' },
    create: {
      name: 'Northwind Interiors',
      slug: 'northwind-interiors',
      ownerId: applicant.id,
      registrationNumber: 'RC-DEMO-111111',
      industry: 'Interior Design',
      contactEmail: 'studio@vibestore.local',
      status: 'UNDER_REVIEW',
      notes: 'Seeking trade pricing for client fit-out projects.',
    },
    update: {},
  });

  await prisma.businessMember.upsert({
    where: { businessId_userId: { businessId: pending.id, userId: applicant.id } },
    create: { businessId: pending.id, userId: applicant.id, role: 'OWNER' },
    update: {},
  });
}

async function main() {
  console.log('▸ Seeding VibeStore…');

  /* ----------------------------- price lists ----------------------------- */
  const retail = await prisma.priceList.upsert({
    where: { code: 'RETAIL' },
    create: { code: 'RETAIL', name: 'Retail', kind: 'RETAIL', currency: 'NGN', isDefault: true, description: 'Default consumer price list.' },
    update: { isDefault: true, isActive: true, currency: 'NGN' },
  });
  const businessList = await prisma.priceList.upsert({
    where: { code: 'BUSINESS_STANDARD' },
    create: { code: 'BUSINESS_STANDARD', name: 'Business · Standard', kind: 'BUSINESS', currency: 'NGN', description: 'Trade pricing for approved business accounts, with quantity breaks.' },
    update: { isActive: true, currency: 'NGN' },
  });

  /* ------------------------------ settings ------------------------------- */
  for (const [key, value] of Object.entries(seedSettings)) await upsertSetting(key, value);

  /* -------------------------------- users -------------------------------- */
  const demo = await seedUsers();
  const buyer = demo.users['buyer@vibestore.local'];
  if (buyer && demo.password) await seedBusiness(buyer.id, demo.password);

  /* ------------------------------ categories ----------------------------- */
  const categoryIds: Record<string, string> = {};
  for (const [index, category] of seedCategories.entries()) {
    const row = await prisma.category.upsert({
      where: { slug: category.slug },
      create: { ...category, position: index },
      update: { name: category.name, description: category.description, imageUrl: category.imageUrl, position: index },
    });
    categoryIds[category.slug] = row.id;
  }

  /* ------------------------------ collections ---------------------------- */
  const collectionIds: Record<string, string> = {};
  for (const [index, collection] of seedCollections.entries()) {
    const row = await prisma.collection.upsert({
      where: { slug: collection.slug },
      create: { ...collection, position: index },
      update: { title: collection.title, description: collection.description, heroImageUrl: collection.heroImageUrl, isFeatured: collection.isFeatured, position: index },
    });
    collectionIds[collection.slug] = row.id;
  }

  /* ------------------------------- catalogue ----------------------------- */
  for (const [index, product] of seedProducts.entries()) {
    const row = await prisma.product.upsert({
      where: { slug: product.slug },
      create: {
        slug: product.slug,
        name: product.name,
        tagline: product.tagline,
        description: product.description,
        highlights: product.highlights,
        attributes: product.attributes,
        badge: product.badge ?? null,
        deliveryNote: product.deliveryNote,
        status: 'ACTIVE',
        featured: product.featured,
        position: index,
        categoryId: categoryIds[product.categorySlug]!,
      },
      update: {
        name: product.name,
        tagline: product.tagline,
        description: product.description,
        highlights: product.highlights,
        attributes: product.attributes,
        badge: product.badge ?? null,
        deliveryNote: product.deliveryNote,
        status: 'ACTIVE',
        featured: product.featured,
        position: index,
        categoryId: categoryIds[product.categorySlug]!,
      },
    });

    // Primary image plus a second angle (reuses the plate for demo purposes).
    await prisma.productMedia.deleteMany({ where: { productId: row.id } });
    await prisma.productMedia.createMany({
      data: [
        { productId: row.id, url: product.image, alt: `${product.name} — studio view`, position: 0 },
        { productId: row.id, url: product.image, alt: `${product.name} — detail view`, position: 1 },
      ],
    });

    for (const slug of product.collectionSlugs) {
      await prisma.collectionProduct.upsert({
        where: { collectionId_productId: { collectionId: collectionIds[slug]!, productId: row.id } },
        create: { collectionId: collectionIds[slug]!, productId: row.id, position: index },
        update: { position: index },
      });
    }

    for (const [variantIndex, variant] of product.variants.entries()) {
      const variantRow = await prisma.variant.upsert({
        where: { sku: variant.sku },
        create: {
          productId: row.id,
          sku: variant.sku,
          name: variant.name,
          options: variant.options,
          position: variantIndex,
          isDefault: variantIndex === 0,
        },
        update: {
          productId: row.id,
          name: variant.name,
          options: variant.options,
          position: variantIndex,
          isDefault: variantIndex === 0,
          isActive: true,
        },
      });

      const prices: { priceListId: string; amountMinor: number; compareAtMinor?: number | null; minQuantity: number }[] = [
        { priceListId: retail.id, amountMinor: variant.priceMinor, compareAtMinor: variant.compareAtMinor ?? null, minQuantity: 1 },
        { priceListId: businessList.id, amountMinor: variant.businessPriceMinor, minQuantity: 1 },
        { priceListId: businessList.id, amountMinor: variant.businessBreakPriceMinor, minQuantity: 10 },
      ];
      for (const price of prices) {
        await prisma.price.upsert({
          where: {
            variantId_priceListId_minQuantity: {
              variantId: variantRow.id,
              priceListId: price.priceListId,
              minQuantity: price.minQuantity,
            },
          },
          create: { variantId: variantRow.id, ...price },
          update: { amountMinor: price.amountMinor, compareAtMinor: price.compareAtMinor ?? null },
        });
      }

      const state = variant.availabilityState ?? (variant.sellableQuantity <= 5 && variant.sellableQuantity > 0 ? 'LOW_STOCK' : 'IN_STOCK');
      await prisma.availability.upsert({
        where: { variantId: variantRow.id },
        create: {
          variantId: variantRow.id,
          state,
          sellableQuantity: variant.sellableQuantity,
          policy: variant.policy ?? 'TRACK_RESERVATIONS',
          leadTimeDays: variant.leadTimeDays ?? null,
        },
        update: {
          state,
          sellableQuantity: variant.sellableQuantity,
          policy: variant.policy ?? 'TRACK_RESERVATIONS',
        },
      });
    }
  }

  /* ------------------------- retire legacy demo rows --------------------- */
  // Only rows from the previous demo catalogue are affected — never products,
  // categories or collections an admin created.
  const activeSlugs = new Set(seedProducts.map((product) => product.slug));
  const retiredProducts = LEGACY_DEMO_PRODUCTS.filter((slug) => !activeSlugs.has(slug));
  if (retiredProducts.length > 0) {
    await prisma.product.deleteMany({ where: { slug: { in: retiredProducts } } });
  }
  const activeCategorySlugs = new Set(seedCategories.map((category) => category.slug));
  const retiredCategories = LEGACY_DEMO_CATEGORIES.filter((slug) => !activeCategorySlugs.has(slug));
  if (retiredCategories.length > 0) {
    // Remove empty legacy categories; anything still referenced is hidden instead.
    await prisma.category.deleteMany({ where: { slug: { in: retiredCategories }, products: { none: {} } } });
    await prisma.category.updateMany({ where: { slug: { in: retiredCategories } }, data: { isActive: false } });
  }
  const activeCollectionSlugs = new Set(seedCollections.map((collection) => collection.slug));
  const retiredCollections = LEGACY_DEMO_COLLECTIONS.filter((slug) => !activeCollectionSlugs.has(slug));
  if (retiredCollections.length > 0) {
    await prisma.collection.deleteMany({ where: { slug: { in: retiredCollections } } });
  }

  /* --------------------------- inventory location ------------------------ */
  const warehouse = await prisma.inventoryLocation.upsert({
    where: { code: 'MAIN' },
    create: { code: 'MAIN', name: 'Main location (unassigned)', country: 'NG' },
    update: {},
  });
  await prisma.inventoryLocation.upsert({
    where: { code: 'UNASSIGNED' },
    create: { code: 'UNASSIGNED', name: 'Unassigned', country: 'NG' },
    update: {},
  });
  void warehouse;

  /* ---------------------------- delivery options ------------------------- */
  for (const option of seedDeliveryOptions) {
    await prisma.deliveryOption.upsert({
      where: { code: option.code },
      create: option,
      update: {
        name: option.name,
        description: option.description,
        feeMinor: option.feeMinor,
        etaMinDays: option.etaMinDays,
        etaMaxDays: option.etaMaxDays,
        position: option.position,
        isActive: true,
      },
    });
  }

  /* ------------------------------ promotions ----------------------------- */
  await prisma.promotion.upsert({
    where: { code: 'VIBE10' },
    create: {
      code: 'VIBE10',
      description: '10% off orders over ₦50,000 (max ₦20,000 off)',
      type: 'PERCENT',
      value: 10,
      minSubtotalMinor: 5000000,
      maxDiscountMinor: 2000000,
      isActive: true,
    },
    update: {},
  });

  /* --------------------------- attribute defs ---------------------------- */
  // Demo catalogue attributes are provisional until final tee specs are signed off.
  const attributeDefs = [
    { key: 'Size', label: 'Size', type: 'text', isVariantAxis: true, isFilterable: true },
    { key: 'Fit', label: 'Fit', type: 'text', isVariantAxis: false, isFilterable: true },
    { key: 'Colour', label: 'Colour', type: 'text', isVariantAxis: false, isFilterable: true },
  ];
  await prisma.attributeDefinition.deleteMany({ where: { key: { in: ['Finish', 'Material'] } } });
  for (const [index, def] of attributeDefs.entries()) {
    await prisma.attributeDefinition.upsert({
      where: { key: def.key },
      create: { ...def, position: index },
      update: { label: def.label, type: def.type, isVariantAxis: def.isVariantAxis, isFilterable: def.isFilterable, position: index },
    });
  }

  /* -------------------------------- summary ------------------------------ */
  const counts = {
    categories: await prisma.category.count(),
    collections: await prisma.collection.count(),
    products: await prisma.product.count(),
    variants: await prisma.variant.count(),
    prices: await prisma.price.count(),
    users: await prisma.user.count(),
  };
  console.log('✓ Seed complete', counts);
  if (Object.keys(demo.users).length > 0) {
    console.log('  Demo accounts seeded (local development only).');
    if (demo.passwordGenerated && demo.password) {
      console.log(`  Generated demo password for this run: ${demo.password}`);
      console.log('  Set SEED_DEMO_PASSWORD in .env to use a fixed local password.');
    } else {
      console.log('  Password source: SEED_DEMO_PASSWORD');
    }
  } else {
    console.log('  Demo accounts skipped (production mode without SEED_DEMO_ACCOUNTS=true).');
  }
}

main()
  .catch((error) => {
    console.error('✗ Seed failed:', error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
