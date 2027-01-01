import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { JwtAuthGuard, PermissionsGuard } from './common/guards';
import { CoreModule } from './core/core.module';
import { AccountModule } from './modules/account/account.module';
import { AdminModule } from './modules/admin/admin.module';
import { AiModule } from './modules/ai/ai.module';
import { AuthModule } from './modules/auth/auth.module';
import { BusinessModule } from './modules/business/business.module';
import { CartModule } from './modules/cart/cart.module';
import { CatalogueModule } from './modules/catalogue/catalogue.module';
import { HealthController } from './modules/health/health.controller';
import { NotificationsModule } from './modules/notifications/notifications.module';
import { OrdersModule } from './modules/orders/orders.module';
import { PaymentsModule } from './modules/payments/payments.module';
import { PricingModule } from './modules/pricing/pricing.module';

@Module({
  imports: [
    // Baseline rate limit; sensitive auth/AI endpoints add tighter @Throttle overrides.
    ThrottlerModule.forRoot([{ name: 'default', ttl: 60_000, limit: 180 }]),
    CoreModule,
    NotificationsModule,
    PricingModule,
    AuthModule,
    CatalogueModule,
    CartModule,
    PaymentsModule,
    OrdersModule,
    BusinessModule,
    AccountModule,
    AiModule,
    AdminModule,
  ],
  controllers: [HealthController],
  providers: [
    // Order matters: throttle → authenticate → authorise.
    { provide: APP_GUARD, useClass: ThrottlerGuard },
    { provide: APP_GUARD, useClass: JwtAuthGuard },
    { provide: APP_GUARD, useClass: PermissionsGuard },
  ],
})
export class AppModule {}
