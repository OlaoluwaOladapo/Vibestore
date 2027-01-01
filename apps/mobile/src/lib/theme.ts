import { colors, radii, spacing } from '@vibestore/shared';
import { Platform } from 'react-native';

/** Mobile theme derived from the shared design tokens. */
export const theme = {
  colors,
  radii,
  spacing,
  fonts: {
    display: Platform.select({ ios: 'Georgia', android: 'serif', default: "Georgia, 'Times New Roman', serif" }) as string,
    sans: Platform.select({ ios: 'System', android: 'sans-serif', default: "Inter, ui-sans-serif, system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif" }) as string,
    mono: Platform.select({ ios: 'Menlo', android: 'monospace', default: 'ui-monospace, Menlo, Consolas, monospace' }) as string,
  },
  /** Minimum accessible touch target (WCAG 2.2 AA). */
  touch: 44,
} as const;

export const shadow = {
  card: {
    shadowColor: '#171717',
    shadowOpacity: 0.06,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 2,
  },
  floating: {
    shadowColor: '#171717',
    shadowOpacity: 0.12,
    shadowRadius: 20,
    shadowOffset: { width: 0, height: 8 },
    elevation: 6,
  },
} as const;
