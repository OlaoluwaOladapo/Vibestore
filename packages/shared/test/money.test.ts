import { describe, expect, it } from 'vitest';
import {
  DEFAULT_CURRENCY,
  formatMoney,
  majorToMinor,
  minorToMajor,
  minorUnitFactor,
  parseMajorInputToMinor,
  sumMinor,
} from '../src/money';

describe('money utilities', () => {
  it('uses the right minor-unit factor per currency', () => {
    expect(minorUnitFactor('NGN')).toBe(100);
    expect(minorUnitFactor('usd')).toBe(100);
    expect(minorUnitFactor('JPY')).toBe(1);
    expect(minorUnitFactor()).toBe(100);
    expect(DEFAULT_CURRENCY).toBe('NGN');
  });

  it('converts between major and minor units', () => {
    expect(majorToMinor(12500.5, 'NGN')).toBe(1250050);
    expect(majorToMinor(19.99, 'USD')).toBe(1999);
    expect(majorToMinor(1500, 'JPY')).toBe(1500);
    expect(minorToMajor(8650000, 'NGN')).toBe(86500);
    expect(minorToMajor(500, 'JPY')).toBe(500);
  });

  it('formats whole amounts without decimals and fractional amounts with decimals', () => {
    expect(formatMoney(8650000, 'NGN', { locale: 'en-NG' })).toMatch(/₦\s?86,500$/);
    expect(formatMoney(125050, 'NGN', { locale: 'en-NG' })).toMatch(/₦\s?1,250\.50$/);
    expect(formatMoney(125050, 'USD', { locale: 'en-US' })).toBe('$1,250.50');
    expect(formatMoney(125000, 'USD', { locale: 'en-US' })).toBe('$1,250');
    expect(formatMoney(125000, 'USD', { locale: 'en-US', showDecimals: true })).toBe('$1,250.00');
    expect(formatMoney(0, 'GBP', { locale: 'en-GB' })).toBe('£0');
  });

  it('parses user input into minor units and rejects nonsense', () => {
    expect(parseMajorInputToMinor('12,500.50')).toBe(1250050);
    expect(parseMajorInputToMinor('₦12500')).toBe(1250000);
    expect(parseMajorInputToMinor('0')).toBe(0);
    expect(parseMajorInputToMinor('1500', 'JPY')).toBe(1500);
    expect(parseMajorInputToMinor('')).toBeNull();
    expect(parseMajorInputToMinor('   ')).toBeNull();
    expect(parseMajorInputToMinor('-')).toBeNull();
    expect(parseMajorInputToMinor('.')).toBeNull();
    expect(parseMajorInputToMinor('abc')).toBeNull();
    expect(parseMajorInputToMinor('-5')).toBeNull();
    expect(parseMajorInputToMinor('12.34.56')).toBeNull();
  });

  it('sums minor amounts', () => {
    expect(sumMinor([])).toBe(0);
    expect(sumMinor([100, 250, 1])).toBe(351);
  });
});
