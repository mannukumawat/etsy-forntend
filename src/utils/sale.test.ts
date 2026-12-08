import { describe, expect, it } from 'vitest';
import { formatCountdown, onlyLeftCount, percentOffOf, saleMsLeft } from './sale';

describe('sale helpers', () => {
  it('formats a countdown as HH:MM:SS and clamps at zero', () => {
    expect(formatCountdown(10 * 3600_000 + 4 * 60_000 + 15_000)).toBe('10:04:15');
    expect(formatCountdown(59_999)).toBe('00:00:59');
    expect(formatCountdown(30 * 24 * 3600_000)).toBe('720:00:00');
    expect(formatCountdown(-5000)).toBe('00:00:00');
  });
  it('computes the whole-number percent off', () => {
    expect(percentOffOf(295152, 79691)).toBe(73);
    expect(percentOffOf(1000, undefined)).toBeUndefined();
    expect(percentOffOf(1000, 1000)).toBeUndefined();
  });
  it('time left is zero without or after the end', () => {
    expect(saleMsLeft({})).toBe(0);
    expect(saleMsLeft({ saleEndsAt: '2026-12-10T00:00:10Z' }, Date.parse('2026-12-10T00:00:00Z'))).toBe(10_000);
    expect(saleMsLeft({ saleEndsAt: '2026-12-10T00:00:10Z' }, Date.parse('2026-12-11T00:00:00Z'))).toBe(0);
  });
  it("'Only N left' prefers the server value, falls back to the client threshold", () => {
    expect(onlyLeftCount({ stockLeft: 3 }, 50, 5)).toBe(3);
    expect(onlyLeftCount({}, 4, 5)).toBe(4);
    expect(onlyLeftCount({}, 6, 5)).toBeNull();
    expect(onlyLeftCount({}, 0, 5)).toBeNull();
  });
});
