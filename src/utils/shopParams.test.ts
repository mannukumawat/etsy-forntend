import { describe, expect, it } from 'vitest';
import { activeFilterCount, parseShopState, shopUrl } from './shopParams';

describe('shopParams', () => {
  it('reads a parent or sub-category slug from the path and ignores the removed group param', () => {
    const state = parseShopState(new URLSearchParams('group=runners&sort=newest'), 'runner');
    expect(state.categories).toEqual(['runner']);
    expect(state.sort).toBe('newest');
    expect('group' in state).toBe(false);
  });

  it('builds /category/:slug for one category and keeps other params', () => {
    const state = parseShopState(new URLSearchParams('min=10&sort=price_asc'), 'rugs');
    expect(shopUrl(state)).toBe('/category/rugs?min=10&sort=price_asc');
  });

  it('uses cat= for several categories on /shop', () => {
    const state = parseShopState(new URLSearchParams('cat=rugs,runner&q=wool'));
    expect(shopUrl(state)).toBe('/shop?q=wool&cat=rugs%2Crunner');
  });

  it('reads attribute filters from attr= and writes them back, counting each value as a filter', () => {
    const state = parseShopState(new URLSearchParams('attr=attr-shape:s1,attr-shape:s2,attr-room:r1&sort=newest'), 'rugs');
    expect(state.attrs).toEqual({ 'attr-shape': ['s1', 's2'], 'attr-room': ['r1'] });
    expect(shopUrl(state)).toBe('/category/rugs?attr=attr-shape%3As1%2Cattr-shape%3As2%2Cattr-room%3Ar1&sort=newest');
    expect(activeFilterCount(state, false)).toBe(3);
    expect(parseShopState(new URLSearchParams('attr=junk')).attrs).toBeUndefined();
  });
});
