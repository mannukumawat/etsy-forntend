import { describe, expect, it } from 'vitest';
import type { AttributeDef, Product, ProductQuery } from '@/types';
import { queryProducts } from './productService';

const defs: AttributeDef[] = [
  { id: 'attr-shape', name: 'Shape', inputType: 'single', maxSelect: null, values: [{ id: 's1', label: 'Oval' }, { id: 's2', label: 'Square' }] },
  { id: 'attr-room', name: 'Room', inputType: 'multi', maxSelect: 2, values: [{ id: 'r1', label: 'Kids' }, { id: 'r2', label: 'Office' }] },
];

const product = (id: string, attrs: Record<string, string[]>): Product =>
  ({
    id, slug: id, name: { en: id }, shortDescription: { en: '' }, materials: { en: '' }, tags: [], options: [], rating: 5,
    categoryId: 'rugs', createdAt: '2026-01-01', featuredRank: 1, attributeValueIds: attrs,
    variants: [{ id: `${id}-v`, sku: id, options: {}, price: 1000, stock: 3, images: [] }],
  }) as unknown as Product;

const catalogue = [
  product('a', { 'attr-shape': ['s1'], 'attr-room': ['r1'] }),
  product('b', { 'attr-shape': ['s2'], 'attr-room': ['r1', 'r2'] }),
  product('c', {}),
];
const base: ProductQuery = { currency: 'USD' };

describe('queryProducts with attribute filters', () => {
  it('filters AND across attributes / OR within one', () => {
    expect(queryProducts({ ...base, attributes: { 'attr-shape': ['s1', 's2'] } }, catalogue, defs).items.map((p) => p.id)).toEqual(['a', 'b']);
    expect(queryProducts({ ...base, attributes: { 'attr-shape': ['s1', 's2'], 'attr-room': ['r2'] } }, catalogue, defs).items.map((p) => p.id)).toEqual(['b']);
    expect(queryProducts({ ...base }, catalogue, defs).total).toBe(3);
  });

  it('counts attribute facets without applying the attribute filter itself', () => {
    const res = queryProducts({ ...base, attributes: { 'attr-shape': ['s1'] } }, catalogue, defs);
    expect(res.total).toBe(1);
    const shape = res.facets.attributes?.find((f) => f.id === 'attr-shape');
    // The other shape value stays visible (count 1) although it is not selected.
    expect(shape?.values).toEqual([{ id: 's1', label: 'Oval', count: 1 }, { id: 's2', label: 'Square', count: 1 }]);
    expect(res.facets.attributes?.find((f) => f.id === 'attr-room')?.values.map((v) => [v.id, v.count])).toEqual([['r1', 2], ['r2', 1]]);
  });

  it('returns no attribute facets without definitions', () => {
    expect(queryProducts(base, catalogue).facets.attributes).toEqual([]);
  });
});
