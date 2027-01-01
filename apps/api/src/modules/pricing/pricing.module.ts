import { Global, Module } from '@nestjs/common';
import { AvailabilityService } from './availability.service';
import { PricingService } from './pricing.service';

/** Pricing & availability are cross-cutting domain services used by most modules. */
@Global()
@Module({
  providers: [PricingService, AvailabilityService],
  exports: [PricingService, AvailabilityService],
})
export class PricingModule {}
