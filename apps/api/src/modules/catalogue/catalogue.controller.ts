import { Controller, Get, Param, Query } from '@nestjs/common';
import {
  compareQuerySchema,
  productQuerySchema,
  recommendationQuerySchema,
  type CategoryDTO,
  type CollectionDTO,
  type ProductCardDTO,
  type ProductDetailDTO,
  type ProductListResponse,
  type ProductQueryInput,
} from '@vibestore/shared';
import { z } from 'zod';
import { CurrentUser, Public, type AuthUser } from '../../common/decorators';
import { zod } from '../../common/zod.pipe';
import { PricingService, type PriceContext } from '../pricing/pricing.service';
import { CatalogueService } from './catalogue.service';

const searchQuerySchema = productQuerySchema.extend({
  q: z.string().trim().min(1, 'Enter a search term').max(120),
});

@Public()
@Controller('products')
export class ProductsController {
  constructor(
    private readonly catalogue: CatalogueService,
    private readonly pricing: PricingService,
  ) {}

  private context(user?: AuthUser): Promise<PriceContext> {
    return this.pricing.contextForUser(user?.id);
  }

  @Get()
  async list(
    @Query(zod(productQuerySchema)) query: ProductQueryInput,
    @CurrentUser() user?: AuthUser,
  ): Promise<ProductListResponse> {
    return this.catalogue.listProducts(query, await this.context(user));
  }

  @Get('compare')
  async compare(@Query(zod(compareQuerySchema)) query: { slugs: string[] }, @CurrentUser() user?: AuthUser): Promise<ProductDetailDTO[]> {
    return this.catalogue.compare(query.slugs, await this.context(user));
  }

  @Get(':slug')
  async detail(@Param('slug') slug: string, @CurrentUser() user?: AuthUser): Promise<ProductDetailDTO> {
    return this.catalogue.getProductBySlug(slug, await this.context(user));
  }

  @Get(':slug/related')
  async related(
    @Param('slug') slug: string,
    @Query(zod(recommendationQuerySchema)) query: { limit: number },
    @CurrentUser() user?: AuthUser,
  ): Promise<ProductCardDTO[]> {
    return this.catalogue.getRelated(slug, await this.context(user), query.limit);
  }
}

@Public()
@Controller('categories')
export class CategoriesController {
  constructor(private readonly catalogue: CatalogueService) {}

  @Get()
  list(): Promise<CategoryDTO[]> {
    return this.catalogue.listCategories();
  }

  @Get(':slug')
  detail(@Param('slug') slug: string): Promise<CategoryDTO> {
    return this.catalogue.getCategory(slug);
  }
}

@Public()
@Controller('collections')
export class CollectionsController {
  constructor(private readonly catalogue: CatalogueService) {}

  @Get()
  list(): Promise<CollectionDTO[]> {
    return this.catalogue.listCollections();
  }

  @Get(':slug')
  detail(@Param('slug') slug: string): Promise<CollectionDTO> {
    return this.catalogue.getCollection(slug);
  }
}

@Public()
@Controller('search')
export class SearchController {
  constructor(
    private readonly catalogue: CatalogueService,
    private readonly pricing: PricingService,
  ) {}

  @Get()
  async search(@Query(zod(searchQuerySchema)) query: ProductQueryInput, @CurrentUser() user?: AuthUser): Promise<ProductListResponse> {
    return this.catalogue.listProducts({ ...query, pageSize: query.pageSize === 12 ? 24 : query.pageSize }, await this.pricing.contextForUser(user?.id));
  }
}
