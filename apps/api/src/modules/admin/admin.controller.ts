import { Body, Controller, Delete, Get, HttpCode, Param, Patch, Post, Query } from '@nestjs/common';
import { z } from 'zod';
import {
  adminAvailabilitySchema,
  adminOrderStatusSchema,
  adminPricingSchema,
  adminProductInputSchema,
  adminSettingsSchema,
  type AdminDashboardDTO,
  type AdminProductInput,
  type OrderDetailDTO,
} from '@vibestore/shared';
import { CurrentUser, RequirePermissions, type AuthUser } from '../../common/decorators';
import { zod } from '../../common/zod.pipe';
import { AdminService } from './admin.service';

const businessReviewSchema = z.object({
  decision: z.enum(['APPROVE', 'REJECT', 'SUSPEND']),
  tier: z.string().trim().max(40).optional(),
  reviewNote: z.string().trim().max(500).optional(),
});

const ordersQuerySchema = z.object({
  status: z.string().trim().max(40).optional(),
  q: z.string().trim().max(120).optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
});

const customersQuerySchema = z.object({
  q: z.string().trim().max(120).optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
});

const customerStatusSchema = z.object({ status: z.enum(['ACTIVE', 'SUSPENDED']) });

const auditQuerySchema = z.object({
  action: z.string().trim().max(80).optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(30),
});

@Controller('admin')
export class AdminController {
  constructor(private readonly admin: AdminService) {}

  /* ------------------------------ dashboard ------------------------------- */

  @Get('dashboard')
  @RequirePermissions('analytics.read')
  dashboard(): Promise<AdminDashboardDTO> {
    return this.admin.dashboard();
  }

  /* ------------------------------- products ------------------------------- */

  @Get('products')
  @RequirePermissions('catalogue.read')
  products() {
    return this.admin.listProducts();
  }

  @Get('products/:id')
  @RequirePermissions('catalogue.read')
  product(@Param('id') id: string) {
    return this.admin.getProduct(id);
  }

  @Post('products')
  @RequirePermissions('catalogue.write')
  createProduct(@CurrentUser() user: AuthUser, @Body(zod(adminProductInputSchema)) body: AdminProductInput) {
    return this.admin.createProduct(body, { id: user.id, role: user.role });
  }

  @Patch('products/:id')
  @RequirePermissions('catalogue.write')
  updateProduct(@CurrentUser() user: AuthUser, @Param('id') id: string, @Body(zod(adminProductInputSchema)) body: AdminProductInput) {
    return this.admin.updateProduct(id, body, { id: user.id, role: user.role });
  }

  @Delete('products/:id')
  @RequirePermissions('catalogue.write')
  archiveProduct(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.admin.archiveProduct(id, { id: user.id, role: user.role });
  }

  @Get('categories')
  @RequirePermissions('catalogue.read')
  categories() {
    return this.admin.listCategoriesAdmin();
  }

  @Get('collections')
  @RequirePermissions('catalogue.read')
  collections() {
    return this.admin.listCollectionsAdmin();
  }

  /* ------------------------------- pricing -------------------------------- */

  @Get('price-lists')
  @RequirePermissions('pricing.read')
  priceLists() {
    return this.admin.priceLists();
  }

  @Post('pricing')
  @HttpCode(200)
  @RequirePermissions('pricing.write')
  upsertPrices(
    @CurrentUser() user: AuthUser,
    @Body(zod(adminPricingSchema)) body: { priceListId: string; prices: { variantId: string; minQuantity: number; amountMinor: number }[] },
  ) {
    return this.admin.upsertPrices(body, { id: user.id, role: user.role });
  }

  /* ----------------------------- availability ----------------------------- */

  @Patch('variants/:variantId/availability')
  @RequirePermissions('availability.write')
  updateAvailability(
    @CurrentUser() user: AuthUser,
    @Param('variantId') variantId: string,
    @Body(zod(adminAvailabilitySchema))
    body: {
      state: 'IN_STOCK' | 'LOW_STOCK' | 'BACKORDER' | 'PREORDER' | 'OUT_OF_STOCK' | 'DISCONTINUED';
      sellableQuantity: number;
      policy: 'TRACK_RESERVATIONS' | 'ALLOW_BACKORDER' | 'SUPPLIER_CONFIRMATION';
      leadTimeDays?: number | null;
    },
  ) {
    return this.admin.updateAvailability(variantId, body, { id: user.id, role: user.role });
  }

  /* -------------------------------- orders -------------------------------- */

  @Get('orders')
  @RequirePermissions('orders.read')
  orders(@Query(zod(ordersQuerySchema)) query: { status?: string; q?: string; page: number; pageSize: number }) {
    return this.admin.listOrders(query);
  }

  @Get('orders/:id')
  @RequirePermissions('orders.read')
  order(@Param('id') id: string): Promise<OrderDetailDTO> {
    // OrdersService is exposed through updateOrderStatus's read path.
    return this.admin.updateOrderStatusRead(id);
  }

  @Patch('orders/:id/status')
  @RequirePermissions('orders.write')
  updateOrderStatus(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body(zod(adminOrderStatusSchema)) body: { status: OrderDetailDTO['status']; note?: string | null },
  ): Promise<OrderDetailDTO> {
    return this.admin.updateOrderStatus(id, body.status, body.note ?? null, { id: user.id, role: user.role });
  }

  /* ------------------------------ customers ------------------------------- */

  @Get('customers')
  @RequirePermissions('customers.read')
  customers(@Query(zod(customersQuerySchema)) query: { q?: string; page: number; pageSize: number }) {
    return this.admin.listCustomers(query);
  }

  @Patch('customers/:id/status')
  @RequirePermissions('customers.write')
  setCustomerStatus(@CurrentUser() user: AuthUser, @Param('id') id: string, @Body(zod(customerStatusSchema)) body: { status: 'ACTIVE' | 'SUSPENDED' }) {
    return this.admin.setCustomerStatus(id, body.status, { id: user.id, role: user.role });
  }

  /* ------------------------------ businesses ------------------------------ */

  @Get('businesses')
  @RequirePermissions('business.review')
  businesses() {
    return this.admin.listBusinesses();
  }

  @Post('businesses/:id/review')
  @HttpCode(200)
  @RequirePermissions('business.review')
  reviewBusiness(@CurrentUser() user: AuthUser, @Param('id') id: string, @Body(zod(businessReviewSchema)) body: { decision: 'APPROVE' | 'REJECT' | 'SUSPEND'; tier?: string; reviewNote?: string }) {
    return this.admin.reviewBusiness(id, body, { id: user.id, role: user.role });
  }

  /* -------------------------------- audit --------------------------------- */

  @Get('audit-log')
  @RequirePermissions('audit.read')
  auditLog(@Query(zod(auditQuerySchema)) query: { action?: string; page: number; pageSize: number }) {
    return this.admin.auditLog(query);
  }

  /* ------------------------------- settings ------------------------------- */

  @Get('settings')
  @RequirePermissions('settings.read')
  settings() {
    return this.admin.getSettings();
  }

  @Patch('settings')
  @RequirePermissions('settings.write')
  updateSettings(@CurrentUser() user: AuthUser, @Body(zod(adminSettingsSchema)) body: Record<string, unknown>) {
    return this.admin.updateSettings(body, { id: user.id, role: user.role });
  }

  @Get('promotions')
  @RequirePermissions('settings.read')
  promotions() {
    return this.admin.promotions();
  }

  @Get('delivery-options')
  @RequirePermissions('settings.read')
  deliveryOptions() {
    return this.admin.deliveryOptions();
  }
}
