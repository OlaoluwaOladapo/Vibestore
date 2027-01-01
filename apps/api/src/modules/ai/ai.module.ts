import { Module } from '@nestjs/common';
import { CartModule } from '../cart/cart.module';
import { CatalogueModule } from '../catalogue/catalogue.module';
import { AiController } from './ai.controller';
import { AiService } from './ai.service';
import { GroundedEngine } from './grounded.engine';
import { OpenAiEngine } from './openai.engine';

@Module({
  imports: [CatalogueModule, CartModule],
  controllers: [AiController],
  providers: [AiService, GroundedEngine, OpenAiEngine],
  exports: [AiService],
})
export class AiModule {}
