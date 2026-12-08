import { describe, expect, it } from 'vitest';
import type { AttributeDef } from '@/types';
import { attributeChipLabel, attributeFilterCount, buildAttributeFacets, matchesAttributes, parseAttributeParam, serializeAttributeParam, toggleAttributeValue } from './attributes';

const defs: AttributeDef[] = [
  { id: 'attr-shape', name: 'Shape', inputType: 'single', maxSelect: null, values: [{ id: 's1', label: 'Oval' }, { id: 's2', label: 'Square' }, { id: 's3', label: 'Circle' }] },
  { id: 'attr-room', name: 'Room', inputType: 'multi', maxSelect: 2, values: [{ id: 'r1', label: 'Kids' }, { id: 'r2', label: 'Office' }] },
];
const products = [
  { attributeValueIds: { 'attr-shape': ['s1'], 'attr-room': ['r1', 'r2'] } },
  { attributeValueIds: { 'attr-shape': ['s2'], 'attr-room': ['r1'] } },
  { attributeValueIds: undefined },
];

describe('attribute URL param', () => {
  it('round-trips and ignores malformed pairs / duplicates', () => {
    const f = parseAttributeParam('attr-shape:s1,attr-shape:s2,attr-room:r1,bad,:x,y:,attr-shape:s1');
    expect(f).toEqual({ 'attr-shape': ['s1', 's2'], 'attr-room': ['r1'] });
    expect(serializeAttributeParam(f)).toBe('attr-shape:s1,attr-shape:s2,attr-room:r1');
    expect(parseAttributeParam(null)).toEqual({});
    expect(attributeFilterCount(f)).toBe(3);
  });
  it('toggles a value on and off, dropping empty attributes', () => {
    const on = toggleAttributeValue({}, 'attr-shape', 's1');
    expect(on).toEqual({ 'attr-shape': ['s1'] });
    expect(toggleAttributeValue(on, 'attr-shape', 's2')).toEqual({ 'attr-shape': ['s1', 's2'] });
    expect(toggleAttributeValue(on, 'attr-shape', 's1')).toEqual({});
  });
});

describe('matchesAttributes: AND across attributes, OR within one', () => {
  it('matches', () => {
    expect(matchesAttributes(products[0], { 'attr-shape': ['s1', 's2'] })).toBe(true);
    expect(matchesAttributes(products[0], { 'attr-shape': ['s2'] })).toBe(false);
    expect(matchesAttributes(products[1], { 'attr-shape': ['s1', 's2'], 'attr-room': ['r2'] })).toBe(false);
    expect(matchesAttributes(products[0], { 'attr-shape': ['s1'], 'attr-room': ['r2'] })).toBe(true);
    expect(matchesAttributes(products[2], { 'attr-shape': ['s1'] })).toBe(false);
    expect(matchesAttributes(products[2], {})).toBe(true);
  });
});

describe('buildAttributeFacets', () => {
  it('counts values in use and hides unused values and attributes', () => {
    const facets = buildAttributeFacets(products, defs);
    expect(facets).toEqual([
      { id: 'attr-shape', name: 'Shape', inputType: 'single', values: [{ id: 's1', label: 'Oval', count: 1 }, { id: 's2', label: 'Square', count: 1 }] },
      { id: 'attr-room', name: 'Room', inputType: 'multi', values: [{ id: 'r1', label: 'Kids', count: 2 }, { id: 'r2', label: 'Office', count: 1 }] },
    ]);
    expect(buildAttributeFacets([{ attributeValueIds: {} }], defs)).toEqual([]);
  });
  it('chip labels come from facets, then definitions, then the raw id', () => {
    const facets = buildAttributeFacets(products, defs);
    expect(attributeChipLabel('attr-shape', 's1', facets, defs)).toBe('Shape: Oval');
    expect(attributeChipLabel('attr-shape', 's3', facets, defs)).toBe('Shape: Circle');
    expect(attributeChipLabel('x', 'y', undefined, undefined)).toBe('y');
  });
});
