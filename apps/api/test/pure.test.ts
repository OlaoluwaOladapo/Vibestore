import { describe, expect, it } from 'vitest';
import { slugify } from '../src/common/slug';
import { parseBudget } from '../src/modules/ai/grounded.engine';

describe('parseBudget', () => {
  it('parses "under / below / budget" maximums', () => {
    expect(parseBudget('Gift ideas under ₦50,000')).toEqual({ maxMinor: 5_000_000 });
    expect(parseBudget('something under 25k')).toEqual({ maxMinor: 2_500_000 });
    expect(parseBudget('below 120,000 naira')).toEqual({ maxMinor: 12_000_000 });
    expect(parseBudget('my budget is 80k')).toEqual({ maxMinor: 8_000_000 });
    expect(parseBudget('up to 1.5m')).toEqual({ maxMinor: 150_000_000 });
  });

  it('parses minimums', () => {
    expect(parseBudget('over ₦100,000')).toEqual({ minMinor: 10_000_000 });
    expect(parseBudget('at least 20k')).toEqual({ minMinor: 2_000_000 });
  });

  it('parses ranges regardless of order', () => {
    expect(parseBudget('between ₦20,000 and ₦50,000')).toEqual({ minMinor: 2_000_000, maxMinor: 5_000_000 });
    expect(parseBudget('50k to 20k')).toEqual({ minMinor: 2_000_000, maxMinor: 5_000_000 });
    expect(parseBudget('around ₦30,000')).toEqual({ maxMinor: 3_000_000 });
  });

  it('returns an empty range when no budget is present', () => {
    expect(parseBudget('a graphic tee for the weekend')).toEqual({});
    expect(parseBudget('')).toEqual({});
    expect(parseBudget('recommend headphones')).toEqual({});
  });

  it('ignores equal ranges and falls through', () => {
    expect(parseBudget('20k to 20k')).toEqual({});
  });
});

describe('slugify', () => {
  it('produces URL-safe slugs', () => {
    expect(slugify('Good Ideas Club Tee')).toBe('good-ideas-club-tee');
    expect(slugify('  Café  Déjà Vu!  ')).toBe('cafe-deja-vu');
    expect(slugify('A/B -- test')).toBe('a-b-test');
  });

  it('truncates to 120 characters', () => {
    expect(slugify('a'.repeat(200))).toHaveLength(120);
  });

  it('falls back when nothing remains', () => {
    expect(slugify('!!!', 'abc123')).toBe('item-abc123');
    expect(slugify('', '')).toMatch(/^item-[a-z0-9]{1,8}$/);
  });
});
