import { Module } from '@nestjs/common';
import { PaymentsController } from './payments.controller';
import { PaymentsService } from './payments.service';
import { FlutterwaveProvider } from './providers/flutterwave.provider';
import { MockPaymentProvider } from './providers/mock.provider';
import { PaystackProvider } from './providers/paystack.provider';

@Module({
  controllers: [PaymentsController],
  providers: [PaymentsService, MockPaymentProvider, PaystackProvider, FlutterwaveProvider],
  exports: [PaymentsService],
})
export class PaymentsModule {}
