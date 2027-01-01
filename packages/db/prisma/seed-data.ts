/**
 * DEMO CATALOGUE SEED — clearly labelled as provisional demo data.
 *
 * VibeStore's product line is original T-shirt designs. No final artwork, fit
 * specs, fabric or pricing have been signed off yet, so every design, price,
 * stock figure and description here is placeholder demo content that exists to
 * exercise the platform end-to-end. All of it is editable in Admin.
 *
 * Artwork: the matching SVGs under apps/web/public/products are hand-authored
 * vector mock-ups from scripts/generate-product-art.mjs — not final prints.
 */

export interface SeedVariant {
  sku: string;
  name: string;
  options: Record<string, string>;
  priceMinor: number;
  compareAtMinor?: number;
  /** BUSINESS_STANDARD price at quantity 1 */
  businessPriceMinor: number;
  /** BUSINESS_STANDARD price at quantity 10+ */
  businessBreakPriceMinor: number;
  sellableQuantity: number;
  availabilityState?: 'IN_STOCK' | 'LOW_STOCK' | 'OUT_OF_STOCK' | 'PREORDER' | 'BACKORDER' | 'DISCONTINUED';
  policy?: 'TRACK_RESERVATIONS' | 'ALLOW_BACKORDER' | 'SUPPLIER_CONFIRMATION';
  leadTimeDays?: number;
}

export interface SeedProduct {
  slug: string;
  name: string;
  tagline: string;
  description: string;
  highlights: string[];
  attributes: Record<string, string>;
  badge?: string;
  deliveryNote: string;
  featured: boolean;
  categorySlug: string;
  collectionSlugs: string[];
  image: string;
  variants: SeedVariant[];
}

/** Size run shared by the demo tees (placeholder sizing, pending final specs). */
const SIZES = ['S', 'M', 'L', 'XL', 'XXL'] as const;

interface TeeSpec {
  code: string;
  priceMinor: number;
  compareAtMinor?: number;
  businessPriceMinor: number;
  businessBreakPriceMinor: number;
  /** Sellable quantity per size, in SIZES order. */
  stock: [number, number, number, number, number];
  /** Sizes explicitly marked OUT_OF_STOCK (quantity should be 0). */
  outOfStock?: readonly (typeof SIZES)[number][];
}

function teeVariants(spec: TeeSpec): SeedVariant[] {
  return SIZES.map((size, index) => {
    const quantity = spec.stock[index]!;
    const outOfStock = spec.outOfStock?.includes(size) ?? false;
    return {
      sku: `VIB-TEE-${spec.code}-${size}`,
      name: size,
      options: { Size: size },
      priceMinor: spec.priceMinor,
      compareAtMinor: spec.compareAtMinor,
      businessPriceMinor: spec.businessPriceMinor,
      businessBreakPriceMinor: spec.businessBreakPriceMinor,
      sellableQuantity: quantity,
      ...(outOfStock ? { availabilityState: 'OUT_OF_STOCK' as const } : {}),
    };
  });
}

const TEE_SIZES_ATTR = 'S–XXL';

export const seedCategories = [
  {
    slug: 'graphic-tees',
    name: 'Graphic tees',
    description: 'Type-led prints and illustrated tees that say something.',
    imageUrl: '/products/good-ideas-club.svg',
  },
  {
    slug: 'statement-tees',
    name: 'Statement tees',
    description: 'Bold graphics on easy silhouettes with a point of view.',
    imageUrl: '/products/main-character.svg',
  },
  {
    slug: 'long-sleeve-tees',
    name: 'Long-sleeve tees',
    description: 'Sleeves for cooler evenings and slower weekends.',
    imageUrl: '/products/slow-sunday.svg',
  },
  {
    slug: 'cropped-tees',
    name: 'Cropped tees',
    description: 'Short, boxy cuts with a sunny outlook.',
    imageUrl: '/products/pocket-sunshine.svg',
  },
  {
    slug: 'everyday-tees',
    name: 'Everyday tees',
    description: 'Easy crew-necks for days that need a little lift.',
    imageUrl: '/products/soft-power.svg',
  },
];

export const seedCollections = [
  {
    slug: 'new-arrivals',
    title: 'Fresh off the press',
    description: 'Just-added T-shirt designs from the VibeStore studio.',
    heroImageUrl: '/products/after-hours.svg',
    isFeatured: true,
  },
  {
    slug: 'loud-and-clear',
    title: 'Loud and clear',
    description: 'Statement graphics and typography built to be read from across the room.',
    heroImageUrl: '/products/main-character.svg',
    isFeatured: true,
  },
  {
    slug: 'slow-weekend',
    title: 'Slow weekend',
    description: 'Long sleeves and soft colours for plans that involve doing less.',
    heroImageUrl: '/products/slow-sunday.svg',
    isFeatured: true,
  },
  {
    slug: 'pocket-joys',
    title: 'Pocket joys',
    description: 'Small prints, cropped cuts and everyday good moods.',
    heroImageUrl: '/products/pocket-sunshine.svg',
    isFeatured: false,
  },
];

export const seedProducts: SeedProduct[] = [
  {
    slug: 'good-ideas-club',
    name: 'Good Ideas Club Tee',
    tagline: 'A walking noticeboard for your best half-formed thoughts.',
    description:
      "Butter-yellow crew-neck tee with a stacked violet 'Good Ideas Club' typographic print, a dashed border and a club badge. No application needed — just ideas.",
    highlights: [
      'Butter-yellow crew-neck tee',
      'Stacked violet Good Ideas Club print',
      'Dashed frame with tiny sparkles and stars',
      'Classic straight-cut silhouette',
    ],
    attributes: { Fit: 'Classic crew', Colour: 'Butter yellow', Sizes: TEE_SIZES_ATTR, Graphic: 'Front chest print' },
    badge: 'Club favourite',
    deliveryNote: 'Delivery estimate is confirmed at checkout once your address is entered.',
    featured: true,
    categorySlug: 'graphic-tees',
    collectionSlugs: ['loud-and-clear'],
    image: '/products/good-ideas-club.svg',
    variants: teeVariants({
      code: 'IDEAS',
      priceMinor: 1850000,
      compareAtMinor: 2200000,
      businessPriceMinor: 1628000,
      businessBreakPriceMinor: 1480000,
      stock: [4, 22, 18, 9, 12],
    }),
  },
  {
    slug: 'main-character',
    name: 'Main Character Tee',
    tagline: 'For days that deserve a soundtrack.',
    description:
      "A loud, electric-violet oversized tee with a huge cream 'MAIN CHARACTER' headline, lime sparkles and coral stars. Subtle it is not — and that's the point.",
    highlights: [
      'Electric-violet oversized tee',
      'Cream Main Character headline print',
      'Lime sparkles and coral stars',
      "Italic 'energy, on purpose.' tagline",
    ],
    attributes: { Fit: 'Oversized', Colour: 'Electric violet', Sizes: TEE_SIZES_ATTR, Graphic: 'Front chest print' },
    badge: 'Fan favourite',
    deliveryNote: 'Delivery estimate is confirmed at checkout once your address is entered.',
    featured: true,
    categorySlug: 'statement-tees',
    collectionSlugs: ['loud-and-clear'],
    image: '/products/main-character.svg',
    variants: teeVariants({
      code: 'MAIN',
      priceMinor: 2450000,
      compareAtMinor: 2900000,
      businessPriceMinor: 2156000,
      businessBreakPriceMinor: 1960000,
      stock: [8, 19, 15, 9, 0],
      outOfStock: ['XXL'],
    }),
  },
  {
    slug: 'soft-power',
    name: 'Soft Power Tee',
    tagline: 'Say it softly. Wear it loudly.',
    description:
      "A lilac crew-neck tee with 'soft power' in flowing italic serif, a coral daisy and two violet blooms. Quiet confidence — with a little wink.",
    highlights: [
      'Lilac crew-neck tee',
      'Italic serif Soft Power print',
      'Coral daisy with two violet blooms',
      'Coral brush underline and violet tagline pill',
    ],
    attributes: { Fit: 'Classic crew', Colour: 'Lilac', Sizes: TEE_SIZES_ATTR, Graphic: 'Front chest print' },
    deliveryNote: 'Delivery estimate is confirmed at checkout once your address is entered.',
    featured: true,
    categorySlug: 'everyday-tees',
    collectionSlugs: ['slow-weekend'],
    image: '/products/soft-power.svg',
    variants: teeVariants({
      code: 'SOFT',
      priceMinor: 1850000,
      businessPriceMinor: 1628000,
      businessBreakPriceMinor: 1480000,
      stock: [9, 16, 20, 11, 3],
    }),
  },
  {
    slug: 'slow-sunday',
    name: 'Slow Sunday Long-Sleeve Tee',
    tagline: 'A whole day with nowhere urgent to be.',
    description:
      "Bone-white long-sleeve tee with a coral setting sun peeking between sky-blue clouds, italic 'Slow Sunday' lettering and 'TAKE YOUR TIME' in spaced mono type.",
    highlights: [
      'Bone-white long-sleeve tee',
      'Coral setting sun with sky-blue clouds',
      'Italic serif Slow Sunday lettering',
      "Spaced mono 'Take Your Time' footer",
    ],
    attributes: { Fit: 'Long sleeve, relaxed', Colour: 'Bone white', Sizes: TEE_SIZES_ATTR, Graphic: 'Front chest print' },
    deliveryNote: 'Delivery estimate is confirmed at checkout once your address is entered.',
    featured: true,
    categorySlug: 'long-sleeve-tees',
    collectionSlugs: ['slow-weekend'],
    image: '/products/slow-sunday.svg',
    variants: teeVariants({
      code: 'SUNDAY',
      priceMinor: 2850000,
      compareAtMinor: 3300000,
      businessPriceMinor: 2508000,
      businessBreakPriceMinor: 2280000,
      stock: [6, 14, 17, 8, 3],
    }),
  },
  {
    slug: 'pocket-sunshine',
    name: 'Pocket Sunshine Tee',
    tagline: 'A little good mood, carried with you.',
    description:
      "Coral cropped tee with a smiling yellow sun peeking out of a stitched chest pocket, above 'pocket sunshine' in italic serif and a tiny 'POCKET-SIZED GOOD MOOD' footer.",
    highlights: [
      'Coral cropped tee',
      'Smiley sun peeking out of a chest pocket',
      'Ink and cream italic serif lettering',
      "Pocket-Sized Good Mood footer",
    ],
    attributes: { Fit: 'Cropped, boxy', Colour: 'Coral', Sizes: TEE_SIZES_ATTR, Graphic: 'Front chest print + pocket' },
    badge: 'New',
    deliveryNote: 'Delivery estimate is confirmed at checkout once your address is entered.',
    featured: true,
    categorySlug: 'cropped-tees',
    collectionSlugs: ['pocket-joys', 'new-arrivals'],
    image: '/products/pocket-sunshine.svg',
    variants: teeVariants({
      code: 'POCKET',
      priceMinor: 2150000,
      businessPriceMinor: 1892000,
      businessBreakPriceMinor: 1720000,
      stock: [9, 15, 12, 6, 7],
    }),
  },
  {
    slug: 'studio-arc',
    name: 'Studio Arc Tee',
    tagline: 'A sunset you can wear, no weather required.',
    description:
      "Ecru oversized tee with a framed print of concentric arcs in violet, coral, lime and sky, like a studio sunset. A tiny 'STUDIO ARC · NO. 04' label sits underneath.",
    highlights: [
      'Ecru oversized tee',
      'Framed concentric arc print in four colours',
      'Dotted halftone corners and a tiny sparkle',
      'Studio Arc No. 04 label',
    ],
    attributes: { Fit: 'Oversized', Colour: 'Ecru', Sizes: TEE_SIZES_ATTR, Graphic: 'Front chest print' },
    badge: 'New',
    deliveryNote: 'Delivery estimate is confirmed at checkout once your address is entered.',
    featured: true,
    categorySlug: 'graphic-tees',
    collectionSlugs: ['loud-and-clear', 'new-arrivals'],
    image: '/products/studio-arc.svg',
    variants: teeVariants({
      code: 'ARC',
      priceMinor: 2450000,
      businessPriceMinor: 2156000,
      businessBreakPriceMinor: 1960000,
      stock: [10, 12, 16, 7, 5],
    }),
  },
  {
    slug: 'tiny-details',
    name: 'Tiny Details Tee',
    tagline: 'A reminder to look a little closer.',
    description:
      "Soft-pink crew-neck tee with a smiling daisy in cream and lime, italic 'tiny details' lettering and 'WORTH A SECOND LOOK' in violet mono type. Small print, big mood.",
    highlights: [
      'Soft-pink crew-neck tee',
      'Smiling daisy with cream petals and lime centre',
      'Italic serif Tiny Details lettering',
      'Violet Worth A Second Look footer',
    ],
    attributes: { Fit: 'Classic crew', Colour: 'Soft pink', Sizes: TEE_SIZES_ATTR, Graphic: 'Front chest print' },
    badge: 'Staff pick',
    deliveryNote: 'Delivery estimate is confirmed at checkout once your address is entered.',
    featured: true,
    categorySlug: 'everyday-tees',
    collectionSlugs: ['pocket-joys', 'slow-weekend'],
    image: '/products/tiny-details.svg',
    variants: teeVariants({
      code: 'TINY',
      priceMinor: 1850000,
      businessPriceMinor: 1628000,
      businessBreakPriceMinor: 1480000,
      // Demo of a fully sold-out design: every size is out of stock.
      stock: [0, 0, 0, 0, 0],
      outOfStock: ['S', 'M', 'L', 'XL', 'XXL'],
    }),
  },
  {
    slug: 'after-hours',
    name: 'After Hours Tee',
    tagline: 'For the version of you that comes out at 9pm.',
    description:
      "Deep-plum crew-neck tee with a sky-blue moon holding an ink city skyline, tiny lit windows and stacked cream-and-coral 'AFTER HOURS' lettering. Built for nights that start late.",
    highlights: [
      'Deep-plum crew-neck tee',
      'Sky-blue moon with an ink night skyline',
      'Coral After Hours headline',
      'Stars scattered across the chest',
    ],
    attributes: { Fit: 'Classic crew', Colour: 'Deep plum', Sizes: TEE_SIZES_ATTR, Graphic: 'Front chest print' },
    badge: 'New',
    deliveryNote: 'Delivery estimate is confirmed at checkout once your address is entered.',
    featured: true,
    categorySlug: 'statement-tees',
    collectionSlugs: ['loud-and-clear', 'new-arrivals'],
    image: '/products/after-hours.svg',
    variants: teeVariants({
      code: 'AFTER',
      priceMinor: 1950000,
      compareAtMinor: 2350000,
      businessPriceMinor: 1716000,
      businessBreakPriceMinor: 1560000,
      stock: [11, 20, 16, 9, 6],
    }),
  },
  {
    slug: 'offline-club',
    name: 'Offline Club Tee',
    tagline: 'Outside is optional.',
    description:
      "Sky-blue cropped tee with a cream cloud, chunky 'OFFLINE' type and a violet 'CLUB' pill. A gentle reminder to put the phone down for a minute.",
    highlights: [
      'Sky-blue cropped tee',
      'Cream cloud graphic',
      'Chunky Offline headline with violet Club pill',
      'Outside Is Optional footer',
    ],
    attributes: { Fit: 'Cropped, boxy', Colour: 'Sky blue', Sizes: TEE_SIZES_ATTR, Graphic: 'Front chest print' },
    deliveryNote: 'Delivery estimate is confirmed at checkout once your address is entered.',
    featured: false,
    categorySlug: 'cropped-tees',
    collectionSlugs: ['pocket-joys', 'loud-and-clear'],
    image: '/products/offline-club.svg',
    variants: teeVariants({
      code: 'OFFLINE',
      priceMinor: 2150000,
      compareAtMinor: 2500000,
      businessPriceMinor: 1892000,
      businessBreakPriceMinor: 1720000,
      stock: [12, 18, 14, 10, 5],
    }),
  },
  {
    slug: 'night-shift',
    name: 'Night Shift Long-Sleeve Tee',
    tagline: 'For the hours when the group chat finally goes quiet.',
    description:
      "Ink-black long-sleeve tee with a lime crescent moon, scattered stars and stacked 'NIGHT SHIFT' lettering under an 'OPEN LATE' header.",
    highlights: [
      'Ink-black long-sleeve tee',
      'Lime crescent moon with scattered stars',
      'Cream and lime Night Shift headline',
      "Spaced mono 'Open Late' header",
    ],
    attributes: { Fit: 'Long sleeve, relaxed', Colour: 'Ink black', Sizes: TEE_SIZES_ATTR, Graphic: 'Front chest print' },
    deliveryNote: 'Delivery estimate is confirmed at checkout once your address is entered.',
    featured: false,
    categorySlug: 'long-sleeve-tees',
    collectionSlugs: ['slow-weekend'],
    image: '/products/night-shift.svg',
    variants: teeVariants({
      code: 'NIGHT',
      priceMinor: 2850000,
      businessPriceMinor: 2508000,
      businessBreakPriceMinor: 2280000,
      stock: [5, 11, 13, 4, 9],
    }),
  },
];

export const seedDeliveryOptions = [
  { code: 'STANDARD', name: 'Standard delivery', description: 'Delivered to your address within the published estimate.', feeMinor: 350000, etaMinDays: 3, etaMaxDays: 7, position: 1 },
  { code: 'EXPRESS', name: 'Express delivery', description: 'Priority handling and faster delivery where available.', feeMinor: 750000, etaMinDays: 1, etaMaxDays: 3, position: 2 },
  { code: 'PICKUP', name: 'Pickup', description: 'Collect from a VibeStore pickup point once confirmed by our team.', feeMinor: 0, etaMinDays: null, etaMaxDays: null, position: 3 },
];

/**
 * Configurable store settings. Tax is disabled by default because the
 * applicable tax treatment is an open business/legal decision — enable and
 * configure in Admin → Settings once confirmed.
 */
export const seedSettings: Record<string, unknown> = {
  taxMode: 'NONE',
  taxRateBps: 0,
  defaultInventoryPolicy: 'TRACK_RESERVATIONS',
  lowStockThreshold: 5,
  storeCurrency: 'NGN',
};
