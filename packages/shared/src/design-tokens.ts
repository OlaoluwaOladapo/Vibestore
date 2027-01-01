/**
 * VibeStore design tokens — single source of truth for web (CSS variables)
 * and mobile (React Native theme).
 *
 * Direction: minimal luxury. White and warm-neutral canvas, restrained violet
 * accent reserved for primary actions and active states.
 */
export const colors = {
  ink: '#171717',
  inkSoft: '#3D3A36',
  canvas: '#FFFFFF',
  surfaceWarm: '#F7F6F3',
  surfaceSand: '#EFEBE4',
  muted: '#77736D',
  border: '#E8E6E1',
  borderStrong: '#D6D2C9',
  violet: '#5737E8',
  violetHover: '#4A2CD1',
  violetSoft: '#EEEAFE',
  violetInk: '#2E1B8F',
  success: '#0F7B5F',
  successSoft: '#E6F4EF',
  warning: '#B25E09',
  warningSoft: '#FDF1E3',
  danger: '#B42318',
  dangerSoft: '#FDECEA',
  white: '#FFFFFF',
  black: '#000000',
} as const;

export const radii = {
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  pill: 999,
} as const;

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  '2xl': 32,
  '3xl': 48,
  '4xl': 64,
  '5xl': 96,
} as const;

export const fonts = {
  sans: "'Inter', ui-sans-serif, system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif",
  display: "'Instrument Serif', ui-serif, Georgia, 'Times New Roman', serif",
  mono: "ui-monospace, 'SFMono-Regular', Menlo, Consolas, monospace",
} as const;

export const breakpoints = {
  sm: 640,
  md: 768,
  lg: 1024,
  xl: 1280,
} as const;

/** Minimum accessible touch target in CSS pixels (WCAG 2.2 AA target size). */
export const MIN_TOUCH_TARGET = 44;

export const brand = {
  name: 'VibeStore',
  tagline: 'Discover better. Shop smarter.',
  announcement: 'Thoughtful finds. Seamless shopping. Discover VibeStore.',
  heroEyebrow: 'A BETTER WAY TO DISCOVER',
  heroHeadline: 'Find what fits your vibe.',
  heroBody:
    'Explore a considered selection, get thoughtful recommendations and shop with confidence.',
  heroCta: 'Explore the collection',
  searchPlaceholder: 'What are you looking for today?',
  aiPrompt: 'Tell VibeStore what you need. We’ll help you narrow it down.',
  businessEntry: 'Buying for your business? Explore business purchasing.',
  trustStrip: ['Secure checkout', 'Helpful support', 'Order updates'],
  newsletter: 'A little inspiration, delivered. Get product news and curated picks.',
  emptyCart: 'Your bag is taking a breather. Discover something you’ll love.',
  noResults: 'We couldn’t find an exact match. Try a different phrase or browse categories.',
} as const;
