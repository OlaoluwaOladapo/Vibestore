import { Global, Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { AppConfigService } from './app-config.service';
import { PrismaService } from './prisma.service';
import { SettingsService } from './settings.service';
import { AuditService } from './audit.service';

/**
 * Core infrastructure shared by every domain module: validated configuration,
 * the Prisma client, store settings and the audit trail writer.
 */
@Global()
@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: ['.env.local', '.env', '../../.env'],
      cache: true,
    }),
  ],
  providers: [AppConfigService, PrismaService, SettingsService, AuditService],
  exports: [AppConfigService, PrismaService, SettingsService, AuditService],
})
export class CoreModule {}
