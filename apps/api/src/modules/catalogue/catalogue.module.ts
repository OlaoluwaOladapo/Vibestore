import { Module } from '@nestjs/common';
import { CategoriesController, CollectionsController, ProductsController, SearchController } from './catalogue.controller';
import { CatalogueService } from './catalogue.service';

@Module({
  controllers: [ProductsController, CategoriesController, CollectionsController, SearchController],
  providers: [CatalogueService],
  exports: [CatalogueService],
})
export class CatalogueModule {}
