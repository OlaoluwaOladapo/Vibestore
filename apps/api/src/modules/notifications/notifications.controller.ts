import { Body, Controller, Delete, HttpCode, Post } from '@nestjs/common';
import { z } from 'zod';
import { pushTokenSchema } from '@vibestore/shared';
import { CurrentUser, type AuthUser } from '../../common/decorators';
import { zod } from '../../common/zod.pipe';
import { PrismaService } from '../../core/prisma.service';

/** Device push-token registration for the Expo mobile app. */
@Controller('notifications')
export class NotificationsController {
  constructor(private readonly prisma: PrismaService) {}

  @Post('push-token')
  @HttpCode(200)
  async registerPushToken(
    @CurrentUser() user: AuthUser,
    @Body(zod(pushTokenSchema)) body: { token: string; platform: 'ios' | 'android' | 'web' },
  ) {
    const saved = await this.prisma.pushToken.upsert({
      where: { token: body.token },
      create: { userId: user.id, token: body.token, platform: body.platform },
      update: { userId: user.id, platform: body.platform, lastSeenAt: new Date() },
    });
    return { id: saved.id, registered: true };
  }

  @Delete('push-token')
  async removePushToken(@CurrentUser() user: AuthUser, @Body(zod(z.object({ token: z.string().trim().min(8).max(255) }))) body: { token: string }) {
    await this.prisma.pushToken.deleteMany({ where: { token: body.token, userId: user.id } });
    return { removed: true };
  }
}
