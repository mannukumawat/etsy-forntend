import { describe, expect, it } from 'vitest';
import { longestProcessing, processingOf } from './processing';

const p = (minDays: number, maxDays: number) => ({ processing: { kind: 'ready_to_dispatch' as const, minDays, maxDays } });

describe('processing time helpers', () => {
  it('reads a product processing range', () => {
    expect(processingOf(p(1, 2))).toEqual({ min: 1, max: 2 });
    expect(processingOf({})).toBeUndefined();
    expect(processingOf(undefined)).toBeUndefined();
  });

  it('takes the longest range across products (the slowest item decides)', () => {
    expect(longestProcessing([p(1, 2), p(3, 5), p(2, 3)])).toEqual({ min: 3, max: 5 });
    expect(longestProcessing([p(1, 2), {}])).toEqual({ min: 1, max: 2 });
    expect(longestProcessing([{}, undefined])).toBeUndefined();
    expect(longestProcessing([])).toBeUndefined();
  });
});
