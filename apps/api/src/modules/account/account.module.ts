import { Module } from '@nestjs/common';
import { CatalogueModule } from '../catalogue/catalogue.module';
import { AccountController, ContentController } from './account.controller';
import { AccountService } from './account.service';

@Module({
  imports: [CatalogueModule],
  controllers: [AccountController, ContentController],
  providers: [AccountService],
  exports: [AccountService],
})
export class AccountModule {}
