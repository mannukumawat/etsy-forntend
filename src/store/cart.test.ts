import { beforeEach, describe, expect, it } from 'vitest';
import { selectCartCount, useCart } from './cart';

describe('cart store', () => {
  beforeEach(() => useCart.getState().clear());

  it('keeps separate lines per variant and caps quantity at the stock limit', () => {
    const { addItem } = useCart.getState();
    expect(addItem('p-mug', 'p-mug--sand', 2, 24)).toBe(2);
    expect(addItem('p-mug', 'p-mug--sage', 1, 12)).toBe(1);
    expect(addItem('p-mug', 'p-mug--blush', 5, 3)).toBe(3);
    expect(addItem('p-mug', 'p-mug--blush', 1, 3)).toBe(0);
    const s = useCart.getState();
    expect(s.lines).toHaveLength(3);
    expect(selectCartCount(s)).toBe(6);
  });

  it('removes a line when quantity is set to zero and can restore it', () => {
    const { addItem, setQuantity, restoreLine } = useCart.getState();
    addItem('p-vase', 'p-vase--default', 1, 4);
    const line = useCart.getState().lines[0];
    setQuantity('p-vase', 'p-vase--default', 0);
    expect(useCart.getState().lines).toHaveLength(0);
    restoreLine(line, 0);
    expect(useCart.getState().lines).toEqual([line]);
  });

  it('normalises coupon codes', () => {
    useCart.getState().applyCoupon('  welcome10 ');
    expect(useCart.getState().couponCode).toBe('WELCOME10');
  });

  it('keeps the same variant with different personalisation as separate lines, and merges identical answers', () => {
    const { addItem, setQuantity, removeItem } = useCart.getState();
    expect(addItem('p-rug', 'p-rug--a', 1, 10, { size: '3x5' })).toBe(1);
    expect(addItem('p-rug', 'p-rug--a', 1, 10, { size: '4x6' })).toBe(1);
    // identical answers (even with spaces / blank extras) merge into the existing line
    expect(addItem('p-rug', 'p-rug--a', 2, 10, { size: ' 3x5 ', note: '  ' })).toBe(2);
    let lines = useCart.getState().lines;
    expect(lines).toHaveLength(2);
    expect(lines.find((l) => l.personalisation?.size === '3x5')?.quantity).toBe(3);
    // a line without answers is yet another line
    addItem('p-rug', 'p-rug--a', 1, 10);
    expect(useCart.getState().lines).toHaveLength(3);
    // quantity changes and removal only touch the exact line
    setQuantity('p-rug', 'p-rug--a', 5, { size: '4x6' });
    lines = useCart.getState().lines;
    expect(lines.find((l) => l.personalisation?.size === '4x6')?.quantity).toBe(5);
    expect(lines.find((l) => l.personalisation?.size === '3x5')?.quantity).toBe(3);
    removeItem('p-rug', 'p-rug--a', { size: '3x5' });
    expect(useCart.getState().lines).toHaveLength(2);
    removeItem('p-rug', 'p-rug--a');
    expect(useCart.getState().lines.map((l) => l.personalisation)).toEqual([{ size: '4x6' }]);
  });

  it('restores a removed personalised line and does not store empty answers', () => {
    const { addItem, removeItem, restoreLine } = useCart.getState();
    addItem('p-rug', 'p-rug--a', 1, 5, { size: '3x5' });
    addItem('p-mug', 'p-mug--a', 1, 5, { x: '   ' });
    expect(useCart.getState().lines[1].personalisation).toBeUndefined();
    const line = useCart.getState().lines[0];
    removeItem('p-rug', 'p-rug--a', line.personalisation);
    restoreLine(line, 0);
    expect(useCart.getState().lines[0]).toEqual(line);
  });

  it('loads an old stored cart (no personalisation) and drops malformed answers', () => {
    const merge = useCart.persist.getOptions().merge!;
    const current = useCart.getState();
    const merged = merge(
      { lines: [
        { productId: 'p', variantId: 'v', quantity: 1, addedAt: 't' },
        { productId: 'p', variantId: 'w', quantity: 2, addedAt: 't', personalisation: { a: ' x ', b: 5 } },
        { productId: 'p', variantId: 'z', quantity: 1, addedAt: 't', personalisation: 'oops' },
      ], couponCode: null },
      current,
    ) as typeof current;
    expect(merged.lines[0]).not.toHaveProperty('personalisation');
    expect(merged.lines[1].personalisation).toEqual({ a: 'x' });
    expect(merged.lines[2]).not.toHaveProperty('personalisation');
  });
});
