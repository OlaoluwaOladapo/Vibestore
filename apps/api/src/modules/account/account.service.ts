import { Injectable } from '@nestjs/common';
import type { Address } from '@vibestore/db';
import type { AddressDTO, AddressInput, ProductCardDTO } from '@vibestore/shared';
import { notFound } from '../../common/errors';
import { PrismaService } from '../../core/prisma.service';
import { CatalogueService } from '../catalogue/catalogue.service';
import { NotificationsService } from '../notifications/notifications.service';
import { PricingService } from '../pricing/pricing.service';

@Injectable()
export class AccountService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly catalogue: CatalogueService,
    private readonly pricing: PricingService,
    private readonly notifications: NotificationsService,
  ) {}

  /* ------------------------------ addresses ------------------------------- */

  private toAddressDTO(address: Address): AddressDTO {
    return {
      id: address.id,
      label: address.label,
      recipientName: address.recipientName,
      phone: address.phone,
      line1: address.line1,
      line2: address.line2,
      city: address.city,
      state: address.state,
      postalCode: address.postalCode,
      country: address.country,
      type: address.type,
      isDefault: address.isDefault,
    };
  }

  async listAddresses(userId: string): Promise<AddressDTO[]> {
    const rows = await this.prisma.address.findMany({ where: { userId }, orderBy: [{ isDefault: 'desc' }, { createdAt: 'desc' }] });
    return rows.map((row) => this.toAddressDTO(row));
  }

  async createAddress(userId: string, input: AddressInput): Promise<AddressDTO> {
    const count = await this.prisma.address.count({ where: { userId } });
    const makeDefault = input.isDefault || count === 0;
    if (makeDefault) {
      await this.prisma.address.updateMany({ where: { userId, type: input.type, isDefault: true }, data: { isDefault: false } });
    }
    const created = await this.prisma.address.create({
      data: {
        userId,
        label: input.label ?? null,
        recipientName: input.recipientName,
        phone: input.phone,
        line1: input.line1,
        line2: input.line2 ?? null,
        city: input.city,
        state: input.state,
        postalCode: input.postalCode ?? null,
        country: input.country,
        type: input.type,
        isDefault: makeDefault,
      },
    });
    return this.toAddressDTO(created);
  }

  async updateAddress(userId: string, addressId: string, input: Partial<AddressInput>): Promise<AddressDTO> {
    const existing = await this.prisma.address.findFirst({ where: { id: addressId, userId } });
    if (!existing) throw notFound('Address');
    if (input.isDefault) {
      await this.prisma.address.updateMany({ where: { userId, type: input.type ?? existing.type, isDefault: true }, data: { isDefault: false } });
    }
    const updated = await this.prisma.address.update({
      where: { id: addressId },
      data: {
        ...(input.label !== undefined ? { label: input.label ?? null } : {}),
        ...(input.recipientName !== undefined ? { recipientName: input.recipientName } : {}),
        ...(input.phone !== undefined ? { phone: input.phone } : {}),
        ...(input.line1 !== undefined ? { line1: input.line1 } : {}),
        ...(input.line2 !== undefined ? { line2: input.line2 ?? null } : {}),
        ...(input.city !== undefined ? { city: input.city } : {}),
        ...(input.state !== undefined ? { state: input.state } : {}),
        ...(input.postalCode !== undefined ? { postalCode: input.postalCode ?? null } : {}),
        ...(input.country !== undefined ? { country: input.country } : {}),
        ...(input.type !== undefined ? { type: input.type } : {}),
        ...(input.isDefault !== undefined ? { isDefault: input.isDefault } : {}),
      },
    });
    return this.toAddressDTO(updated);
  }

  async removeAddress(userId: string, addressId: string): Promise<void> {
    const existing = await this.prisma.address.findFirst({ where: { id: addressId, userId } });
    if (!existing) throw notFound('Address');
    await this.prisma.address.delete({ where: { id: addressId } });
  }

  /* ------------------------------ saved items ----------------------------- */

  async listSaved(userId: string): Promise<ProductCardDTO[]> {
    const saved = await this.prisma.savedItem.findMany({ where: { userId }, orderBy: { createdAt: 'desc' }, take: 100 });
    const ctx = await this.pricing.contextForUser(userId);
    return this.catalogue.getCardsByIds(saved.map((item) => item.productId), ctx);
  }

  async addSaved(userId: string, productId: string): Promise<ProductCardDTO[]> {
    const product = await this.prisma.product.findFirst({ where: { id: productId, status: 'ACTIVE' } });
    if (!product) throw notFound('Product');
    await this.prisma.savedItem.upsert({
      where: { userId_productId: { userId, productId } },
      create: { userId, productId },
      update: {},
    });
    return this.listSaved(userId);
  }

  async removeSaved(userId: string, productId: string): Promise<ProductCardDTO[]> {
    await this.prisma.savedItem.deleteMany({ where: { userId, productId } });
    return this.listSaved(userId);
  }

  /* ------------------------------- consents ------------------------------- */

  async recordConsent(subjectId: string, input: { purpose: string; choice: 'GRANTED' | 'DENIED' | 'WITHDRAWN'; noticeVersion: string; sourceContext?: string }) {
    const record = await this.prisma.consentRecord.create({
      data: {
        subjectId,
        purpose: input.purpose,
        noticeVersion: input.noticeVersion,
        choice: input.choice,
        captureMethod: 'web_form',
        sourceContext: input.sourceContext ?? null,
        locale: 'en-NG',
        ...(input.choice === 'WITHDRAWN' ? { withdrawnAt: new Date() } : {}),
      },
    });
    if (input.purpose === 'marketing_email') {
      // subjectId is the user id for signed-in shoppers; ignore unknown ids.
      const user = await this.prisma.user.findUnique({ where: { id: subjectId } });
      if (user) {
        await this.prisma.user.update({ where: { id: user.id }, data: { marketingOptIn: input.choice === 'GRANTED' } });
        if (input.choice !== 'GRANTED') {
          await this.prisma.newsletterSubscriber.updateMany({
            where: { email: user.email },
            data: { isActive: false, unsubscribedAt: new Date() },
          });
        }
      }
    }
    return { id: record.id, purpose: record.purpose, choice: record.choice, noticeVersion: record.noticeVersion, capturedAt: record.capturedAt.toISOString() };
  }

  async listConsents(userId: string) {
    const rows = await this.prisma.consentRecord.findMany({ where: { subjectId: userId }, orderBy: { capturedAt: 'desc' }, take: 100 });
    return rows.map((row) => ({
      id: row.id,
      purpose: row.purpose,
      choice: row.choice,
      noticeVersion: row.noticeVersion,
      sourceContext: row.sourceContext,
      capturedAt: row.capturedAt.toISOString(),
      withdrawnAt: row.withdrawnAt?.toISOString() ?? null,
    }));
  }

  /* --------------------------- newsletter / contact ----------------------- */

  async subscribeNewsletter(email: string, consent: boolean) {
    const subscriber = await this.prisma.newsletterSubscriber.upsert({
      where: { email },
      create: { email, isActive: consent },
      update: { isActive: consent, unsubscribedAt: consent ? null : new Date() },
    });
    return { subscribed: subscriber.isActive };
  }

  async submitContactMessage(input: { name: string; email: string; subject: string; message: string }) {
    const created = await this.prisma.contactMessage.create({ data: input });
    await this.notifications.sendEmail({
      to: 'support@vibestore.local',
      subject: `Contact form: ${input.subject}`,
      text: `From ${input.name} <${input.email}>\n\n${input.message}`,
      tag: 'business',
    });
    return { id: created.id, received: true };
  }
}
