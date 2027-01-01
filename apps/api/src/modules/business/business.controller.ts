import { Body, Controller, Get, HttpCode, Post } from '@nestjs/common';
import { businessApplicationSchema, type BusinessApplicationInput, type BusinessDTO, type OrderSummaryDTO } from '@vibestore/shared';
import { CurrentUser, type AuthUser } from '../../common/decorators';
import { zod } from '../../common/zod.pipe';
import { BusinessService } from './business.service';

@Controller('business')
export class BusinessController {
  constructor(private readonly business: BusinessService) {}

  /** Submit a business account application for review. */
  @Post('apply')
  @HttpCode(200)
  apply(@CurrentUser() user: AuthUser, @Body(zod(businessApplicationSchema)) body: BusinessApplicationInput): Promise<BusinessDTO> {
    return this.business.apply(user.id, body);
  }

  /** The caller's business profile, or null when they have not applied. */
  @Get('me')
  me(@CurrentUser() user: AuthUser): Promise<BusinessDTO | null> {
    return this.business.myBusiness(user.id);
  }

  @Get('orders')
  orders(@CurrentUser() user: AuthUser): Promise<OrderSummaryDTO[]> {
    return this.business.listOrders(user.id);
  }

  @Get('invoices')
  invoices(@CurrentUser() user: AuthUser) {
    return this.business.invoices(user.id);
  }
}
