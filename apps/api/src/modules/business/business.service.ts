import { Injectable } from '@nestjs/common';
import type { Business, BusinessMember, PriceList } from '@vibestore/db';
import type { BusinessApplicationInput, BusinessDTO, OrderSummaryDTO } from '@vibestore/shared';
import { conflict, notFound } from '../../common/errors';
import { slugify, withSlugSuffix } from '../../common/slug';
import { AuditService } from '../../core/audit.service';
import { PrismaService } from '../../core/prisma.service';
import { NotificationsService } from '../notifications/notifications.service';
import { OrdersService } from '../orders/orders.service';

type BusinessWithRelations = Business & {
  priceList: PriceList | null;
  members: (BusinessMember & { user: { id: string; email: string; firstName: string; lastName: string } })[];
};

@Injectable()
export class BusinessService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly orders: OrdersService,
    private readonly audit: AuditService,
    private readonly notifications: NotificationsService,
  ) {}

  private toDTO(business: BusinessWithRelations): BusinessDTO {
    return {
      id: business.id,
      name: business.name,
      slug: business.slug,
      registrationNumber: business.registrationNumber,
      taxId: business.taxId,
      industry: business.industry,
      contactEmail: business.contactEmail,
      contactPhone: business.contactPhone,
      status: business.status,
      tier: business.tier,
      priceListCode: business.priceList?.code ?? null,
      reviewNote: business.reviewNote,
      verifiedAt: business.verifiedAt ? business.verifiedAt.toISOString() : null,
      createdAt: business.createdAt.toISOString(),
      members: business.members.map((member) => ({
        userId: member.userId,
        email: member.user.email,
        firstName: member.user.firstName,
        lastName: member.user.lastName,
        role: member.role,
      })),
    };
  }

  private readonly include = {
    priceList: true,
    members: { include: { user: { select: { id: true, email: true, firstName: true, lastName: true } } } },
  } as const;

  async myBusiness(userId: string): Promise<BusinessDTO | null> {
    const membership = await this.prisma.businessMember.findFirst({
      where: { userId },
      orderBy: { createdAt: 'asc' },
      include: { business: { include: this.include } },
    });
    if (!membership) return null;
    return this.toDTO(membership.business);
  }

  /** The approved business the user may purchase on behalf of, if any. */
  async purchasingBusiness(userId: string): Promise<{ id: string; name: string } | null> {
    const membership = await this.prisma.businessMember.findFirst({
      where: { userId, role: { in: ['OWNER', 'PURCHASER'] }, business: { status: 'APPROVED' } },
      orderBy: { createdAt: 'asc' },
      include: { business: true },
    });
    return membership ? { id: membership.businessId, name: membership.business.name } : null;
  }

  async apply(userId: string, input: BusinessApplicationInput): Promise<BusinessDTO> {
    const existing = await this.prisma.businessMember.findFirst({ where: { userId } });
    if (existing) {
      throw conflict('BUSINESS_EXISTS', 'This account is already linked to a business. Contact support if you need to make changes.');
    }

    let slug = slugify(input.businessName, userId.slice(-6));
    if (await this.prisma.business.findUnique({ where: { slug } })) slug = withSlugSuffix(slug);

    const business = await this.prisma.$transaction(async (tx) => {
      const created = await tx.business.create({
        data: {
          name: input.businessName,
          slug,
          ownerId: userId,
          registrationNumber: input.registrationNumber ?? null,
          taxId: input.taxId ?? null,
          industry: input.industry ?? null,
          contactEmail: input.contactEmail ?? null,
          contactPhone: input.contactPhone ?? null,
          website: input.website ?? null,
          monthlyVolume: input.monthlyVolume ?? null,
          notes: input.notes ?? null,
          status: 'SUBMITTED',
        },
      });
      await tx.businessMember.create({ data: { businessId: created.id, userId, role: 'OWNER' } });
      return created;
    });

    await this.audit.record({ actorId: userId, action: 'business.application_submitted', entityType: 'Business', entityId: business.id, metadata: { name: business.name } });

    const full = await this.prisma.business.findUniqueOrThrow({ where: { id: business.id }, include: this.include });
    return this.toDTO(full);
  }

  async review(
    businessId: string,
    input: { decision: 'APPROVE' | 'REJECT' | 'SUSPEND'; tier?: string; reviewNote?: string },
    actor: { id: string; role: string },
  ): Promise<BusinessDTO> {
    const business = await this.prisma.business.findUnique({ where: { id: businessId }, include: { members: true } });
    if (!business) throw notFound('Business account');

    if (input.decision === 'APPROVE') {
      const priceList = await this.prisma.priceList.findFirst({ where: { kind: 'BUSINESS', isActive: true }, orderBy: { code: 'asc' } });
      if (!priceList) throw conflict('NO_BUSINESS_PRICE_LIST', 'No active business price list is configured. Create one before approving business accounts.');
      await this.prisma.$transaction(async (tx) => {
        await tx.business.update({
          where: { id: businessId },
          data: {
            status: 'APPROVED',
            tier: input.tier ?? business.tier ?? 'STANDARD',
            priceListId: priceList.id,
            reviewNote: input.reviewNote ?? null,
            verifiedAt: new Date(),
          },
        });
        // The owner gains business purchasing capabilities.
        await tx.user.updateMany({
          where: { id: { in: business.members.map((m) => m.userId) }, role: 'CUSTOMER' },
          data: { role: 'BUSINESS_ADMIN' },
        });
      });
      await this.notifications.sendEmail({
        to: business.contactEmail ?? business.members[0]?.userId ?? 'business@vibestore.local',
        subject: 'Your VibeStore business account is approved',
        text: `Good news — ${business.name} has been approved. Business pricing and quantity breaks are now active when you sign in.`,
        tag: 'business',
      });
    } else {
      await this.prisma.business.update({
        where: { id: businessId },
        data: {
          status: input.decision === 'REJECT' ? 'REJECTED' : 'SUSPENDED',
          reviewNote: input.reviewNote ?? null,
          ...(input.decision === 'SUSPEND' ? { priceListId: null } : {}),
        },
      });
    }

    await this.audit.record({
      actorId: actor.id,
      actorRole: actor.role,
      action: `business.${input.decision.toLowerCase()}`,
      entityType: 'Business',
      entityId: businessId,
      metadata: { note: input.reviewNote ?? null, tier: input.tier ?? null },
    });

    const updated = await this.prisma.business.findUniqueOrThrow({ where: { id: businessId }, include: this.include });
    return this.toDTO(updated);
  }

  async listForAdmin(status?: string) {
    const rows = await this.prisma.business.findMany({
      where: status ? { status: status as never } : undefined,
      include: this.include,
      orderBy: [{ status: 'asc' }, { createdAt: 'desc' }],
      take: 200,
    });
    return rows.map((row) => this.toDTO(row));
  }

  async listOrders(userId: string): Promise<OrderSummaryDTO[]> {
    const membership = await this.prisma.businessMember.findFirst({ where: { userId }, orderBy: { createdAt: 'asc' } });
    if (!membership) return [];
    return this.orders.listForBusiness(membership.businessId);
  }

  async invoices(userId: string) {
    const membership = await this.prisma.businessMember.findFirst({ where: { userId }, orderBy: { createdAt: 'asc' } });
    if (!membership) return [];
    const rows = await this.prisma.invoice.findMany({
      where: { businessId: membership.businessId },
      include: { order: { select: { number: true, createdAt: true } } },
      orderBy: { issuedAt: 'desc' },
      take: 200,
    });
    return rows.map((row) => ({
      id: row.id,
      number: row.number,
      status: row.status,
      amountMinor: row.amountMinor,
      currency: row.currency,
      issuedAt: row.issuedAt.toISOString(),
      dueAt: row.dueAt?.toISOString() ?? null,
      orderNumber: row.order.number,
    }));
  }
}
