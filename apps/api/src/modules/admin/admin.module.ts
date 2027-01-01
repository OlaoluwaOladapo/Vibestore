import { Module } from '@nestjs/common';
import { BusinessModule } from '../business/business.module';
import { OrdersModule } from '../orders/orders.module';
import { AdminController } from './admin.controller';
import { AdminService } from './admin.service';

@Module({
  imports: [OrdersModule, BusinessModule],
  controllers: [AdminController],
  providers: [AdminService],
})
export class AdminModule {}
