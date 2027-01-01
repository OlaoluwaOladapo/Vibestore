# Database

PostgreSQL with Prisma ORM. Schema: `packages/db/prisma/schema.prisma` (38 models, 20 enums). Seed: `packages/db/prisma/seed.ts` with data in `seed-data.ts`.

## Conventions

- **IDs**: `cuid()` strings. Human-facing identifiers are separate unique fields (`Order.number`, `Invoice.number`, `Product.slug`, `User.email`, …).
- **Money**: always integer minor units (kobo for NGN, cents for USD/GBP) with an explicit `currency` on prices, carts and orders. Never floats. Display formatting happens in the clients via `@vibestore/shared` `formatMoney`.
- **Time**: UTC `DateTime` columns; status history is append-only via `OrderStatusEvent`.
- **Tax**: `taxMode` store setting (`NONE`, …) and rate in basis points; see `SettingsService`/`StoreSetting`.
- **Availability vs stock**: `Availability` holds the sellable snapshot (quantity, state, policy, lead time) used by pricing/checkout decisions. `InventoryLocation` + `InventoryLevel` model physical stock per location for future multi-location/owned-stock operations. The seed creates two locations (`MAIN` — "Main location (unassigned)" — and `UNASSIGNED`) but writes only `Availability` rows; `InventoryLevel` records and any synchronisation between physical stock and sellable availability are not implemented yet.
- **Soft vs hard delete**: catalogue deletes are handled in services (products are archived/deactivated rather than physically dropped where history depends on them, e.g. order items snapshot product name/variant/price).

## Models by domain

### Identity, access and consent
- `User` — account, password hash, role (`UserRole`), status (`AccountStatus`), verification flags.
- `RefreshToken` — hashed opaque refresh tokens with expiry/rotation/revocation metadata.
- `VerificationToken` — email verification and password reset tokens (`VerificationTokenType`).
- `PushToken` — Expo push tokens per user/device (`platform`).
- `Address` — saved addresses (`AddressType`: shipping/billing etc.).
- `ConsentRecord` — immutable consent choices (`ConsentChoice`) with purpose, notice version, capture method and timestamps.
- `AuditEvent` — staff/admin action trail (actor, action, entity, before/after summary, IP/request id when available).

### Business accounts (B2B)
- `Business` — company profile, `BusinessStatus` (`DRAFT`/`SUBMITTED`/`UNDER_REVIEW`/`APPROVED`/`REJECTED`/`SUSPENDED`), tier, assigned `priceListId`.
- `BusinessMember` — links users to a business with `BusinessMemberRole`; drives `BUSINESS_BUYER`/`BUSINESS_ADMIN` access and price context.

### Catalogue
- `Category` — hierarchical-capable taxonomy with slug/position.
- `Collection` + `CollectionProduct` — curated edits and ordering.
- `AttributeDefinition` — configurable filterable attributes for search facets.
- `Product` — slug, name, description, highlights, attributes (JSON), badge, status (`ProductStatus`), featured/position, SEO fields, category.
- `ProductMedia` — images/videos per product with alt text and position.
- `Variant` — SKU, option values, barcode, position, active flag; prices and availability hang off variants.

### Pricing and availability
- `PriceList` — `PriceListKind`: `RETAIL`, `BUSINESS`, `PROMO`; currency; active flag.
- `Price` — unique `(variantId, priceListId, minQuantity)` with `amountMinor`, optional `compareAtMinor`, optional date window. Multiple rows per list form quantity breaks.
- `Availability` — one row per variant: `sellableQuantity`, state (`AvailabilityState`), `policy` (`InventoryPolicy`), lead time, low-stock threshold.
- `InventoryLocation` / `InventoryLevel` — physical locations and per-variant quantities.
- `Promotion` — coupon codes with `DiscountType`, value, minimum subtotal, usage caps/windows, eligible scope.
- `DeliveryOption` — admin-managed delivery methods (name, fee, ETA range as *estimates*, active, position).

### Cart and orders
- `Cart` / `CartItem` — owned by a `userId` or `anonymousId` string; status (`CartStatus`); coupon code; unique line per variant.
- `SavedItem` — user product shortlist.
- `Order` — order `number`, owning user, status (`OrderStatus`), payment status, currency, money totals (subtotal, discount, shipping, tax, total), shipping address snapshot, phone, customer note, optional business reference, coupon snapshot, placed/cancelled timestamps.
- `OrderItem` — snapshot of product name, slug, variant name, image URL, unit price and line total at purchase time; quantity.
- `OrderStatusEvent` — append-only timeline (from → to, note, actor, timestamp).
- `Shipment` — fulfilment/shipment record (`ShipmentStatus`, carrier/tracking fields — unused until logistics integration).
- `Invoice` — business invoice record (`InvoiceStatus`) linked to orders.
- `Payment` — provider, reference, status (`PaymentStatus`), amount, currency, authorization URL, idempotency key, provider metadata.
- `Refund` — refund record tied to a payment/order (manual flow until provider integration).

### Content, notifications and AI
- `StoreSetting` — key/value JSON store settings (tax mode/rate, inventory policy, store defaults, announcement, etc.). Defaults in `SettingsService.DEFAULT_SETTINGS`.
- `NewsletterSubscriber` — email capture with consent fields.
- `ContactMessage` — contact form submissions with status (`ContactMessageStatus`).
- `AIConversation` — conversation thread per user or anonymous id, optional context product.
- `AIMessage` — `AIMessageRole` (`USER`/`ASSISTANT`/`SYSTEM`/`TOOL`), content, product/action metadata, source/model, token usage and flags.

## Pricing and availability rules in data

- **Unit price** = `resolveUnitPrice(rows, priceListId, quantity)` from `@vibestore/shared`: rows for the active list sorted by `minQuantity`; pick the largest `minQuantity <= quantity`.
- **Business pricing**: an approved business member's `PriceContext` uses the business `priceListId`; variants without a row on that list fall back to RETAIL when configured. Unapproved/pending businesses stay on RETAIL.
- **Stock state**: `deriveStockState(sellableQuantity, lowStockThreshold, policy)` → `OUT_OF_STOCK` at ≤ 0, `LOW_STOCK` at ≤ threshold (default 5), otherwise `IN_STOCK`.
- **Purchasability**: `canFulfil(snapshot, qty)` in `packages/shared/src/availability.ts` is authoritative for the client-facing decision and labels. See tests in `packages/shared/test/availability.test.ts` for all policy/state combinations.

## Seeding

`npm run bootstrap:db` (root) runs:
1. `prisma generate` — regenerates the client into `packages/db/generated` (git-ignored) and the package build.
2. `prisma db push --skip-generate` — syncs the schema to `DATABASE_URL` without migrations.
3. `tsx prisma/seed.ts` — idempotent seed (upserts).

Seed contents:
- Sample accounts (staff, customer and business roles) with Argon2 hashes, including an approved business membership and business price list plus a pending business application. Sample accounts are skipped when `NODE_ENV=production` unless `SEED_DEMO_ACCOUNTS=true`; their password comes from `SEED_DEMO_PASSWORD` or is generated for local development.
- **Sample T-shirt catalogue.** The seed ships 10 sample designs with hand-authored SVG mockup plates in `apps/web/public/products` (generated by `scripts/generate-product-art.mjs`):
  - 5 categories: Graphic tees (`graphic-tees`), Statement tees (`statement-tees`), Long-sleeve tees (`long-sleeve-tees`), Cropped tees (`cropped-tees`), Everyday tees (`everyday-tees`) — two designs each.
  - 4 collections: `new-arrivals` ("Fresh off the press", 3 tees), `loud-and-clear` ("Loud and clear", 5), `slow-weekend` ("Slow weekend", 4), `pocket-joys` ("Pocket joys", 3).
  - 10 designs (`good-ideas-club`, `main-character`, `soft-power`, `slow-sunday`, `pocket-sunshine`, `studio-arc`, `tiny-details`, `after-hours`, `offline-club`, `night-shift`), each with 5 size variants `S`–`XXL` (50 variants, SKUs `VIB-TEE-<CODE>-<SIZE>`), retail prices (₦18,500–₦28,500), optional compare-at prices, a business price list with quantity breaks, and one `Availability` row per variant. Eight designs are marked featured — all except `offline-club` and `night-shift` — and the homepage rail shows those eight.
  - Attribute definitions: `Size` (variant axis, filterable), `Fit` and `Colour` (filterable). Legacy `Finish` and `Material` definitions are removed.
- Seeded availability states: most variants are `IN_STOCK`; variants with 1–5 units derive `LOW_STOCK` (Good Ideas Club Tee `S`; Soft Power Tee, Slow Sunday Long-Sleeve Tee, Studio Arc Tee and Offline Club Tee `XXL`; Night Shift Long-Sleeve Tee `S` and `XL`), `Tiny Details Tee` is explicitly `OUT_OF_STOCK` in every size and `Main Character Tee` in `XXL` is explicitly `OUT_OF_STOCK`. Product-card chips read the cheapest/first variant, so Good Ideas Club shows “Low stock” and Tiny Details shows “Out of stock”. There are no seeded `PREORDER`, `BACKORDER`, `DISCONTINUED` or `SUPPLIER_CONFIRMATION`/`ALLOW_BACKORDER` examples — those paths are covered by unit tests in `packages/shared/test/availability.test.ts`.
- 3 delivery options (Standard delivery, Express delivery, Pickup) with provisional fees/estimates.
- `VIBE10` promotion (10% off, ₦50,000 minimum subtotal — roughly three tees), initial store settings (`taxMode: NONE`, `TRACK_RESERVATIONS` default policy, `NGN`) and the two inventory locations `MAIN` and `UNASSIGNED` (no `InventoryLevel` rows).
- Placing an order decrements `Availability.sellableQuantity` for `TRACK_RESERVATIONS` variants; cancelling or refunding restores it. `scripts/smoke-api.mjs` restores the units its demo order reserved so repeated smoke runs do not deplete seed stock.
- **Legacy demo cleanup:** re-running the seed retires the original non-tee demo catalogue — the 10 legacy product slugs, the legacy collections (`the-desk-edit`, `evening-ritual`, `everyday-carry`) and empty legacy categories are deleted; legacy categories still referenced are hidden. Existing order items keep their product/variant name, slug and price snapshots because `OrderItem.productId`/`variantId` are set to null on delete. Admin-created products, accounts and orders are left untouched.

The seed is safe to re-run; it upserts catalogue/account data by unique keys and does not delete user-created orders. Demo orders created by the smoke script and admin edits to catalogue/availability persist until the database is reset.

## Local database options

| Option | Host/port | Notes |
| --- | --- | --- |
| Embedded PostgreSQL (`npm run db:start`) | `localhost:55432`, db `vibestore`, user/pass `postgres`/`postgres` | Data in `.data/pg` (git-ignored), PostgreSQL 17 via `embedded-postgres`, UTF-8 cluster |
| Docker Compose `postgres` service | host `localhost:55432` → container `5432`, db `vibestore` | `postgres:16-alpine`, password from `POSTGRES_PASSWORD` (default `postgres`), named volume `pgdata` |

Both match the default `DATABASE_URL` in `.env.example`.

## Migrations

There is no `prisma/migrations` baseline yet; development uses `prisma db push`. Before staging/production:

1. Stop writes and choose a baseline database.
2. Run `npx prisma migrate dev --name init` in `packages/db` to create the initial migration, commit it, and switch deployments to `prisma migrate deploy`.
3. Never use `db push` against production.

## Backups and retention (not yet configured)

Production backups, point-in-time recovery and restore tests are hosting-platform responsibilities. Define retention periods for orders, consent evidence and AI conversations before launch (see `docs/SECURITY.md`).
