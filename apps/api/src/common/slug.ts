/** URL-safe slug helper. Falls back to a random suffix if the result is empty. */
export function slugify(input: string, fallbackSuffix = ''): string {
  const base = input
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 120);
  if (base) return base;
  return `item-${fallbackSuffix || Math.random().toString(36).slice(2, 8)}`;
}

/** Append a short random suffix to disambiguate a slug collision. */
export function withSlugSuffix(slug: string): string {
  return `${slug.slice(0, 100)}-${Math.random().toString(36).slice(2, 6)}`;
}
