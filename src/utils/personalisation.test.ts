import { describe, expect, it } from 'vitest';
import type { ProductPersonalisation } from '@/types';
import {
  cartLineKey,
  cleanPersonalisationValue,
  compactPersonalisation,
  describeLinePersonalisation,
  personalisationFromOrderLine,
  personalisationKey,
  validatePersonalisation,
} from './personalisation';
import { toCheckoutLine } from './cart';

const text: ProductPersonalisation = { id: 'f-size', title: 'Custom size', type: 'text', required: true, maxLength: 10, options: [] };
const list: ProductPersonalisation = { id: 'f-col', title: 'Colour', type: 'list', required: false, maxLength: 256, options: [{ id: 'o1', label: 'Red' }, { id: 'o2', label: 'Blue' }] };

describe('personalisation answers', () => {
  it('cleans control characters and trims, keeping newlines', () => {
    expect(cleanPersonalisationValue('  a\u0000b\nc  ')).toBe('ab\nc');
  });

  it('compacts to the non-blank answers, or undefined when there are none', () => {
    expect(compactPersonalisation({ a: ' x ', b: '   ' })).toEqual({ a: 'x' });
    expect(compactPersonalisation({ a: '  ' })).toBeUndefined();
    expect(compactPersonalisation(undefined)).toBeUndefined();
  });

  it('builds a stable key: order-independent and blank-insensitive', () => {
    expect(personalisationKey({ b: '2', a: '1' })).toBe(personalisationKey({ a: '1', b: ' 2 ', c: '' }));
    expect(personalisationKey({ a: '1' })).not.toBe(personalisationKey({ a: '2' }));
    expect(personalisationKey(undefined)).toBe(personalisationKey({}));
  });

  it('a cart line key separates the same variant with different answers', () => {
    const base = { productId: 'p', variantId: 'v' };
    expect(cartLineKey({ ...base, personalisation: { a: '1' } })).not.toBe(cartLineKey({ ...base, personalisation: { a: '2' } }));
    expect(cartLineKey({ ...base })).toBe(cartLineKey({ ...base, personalisation: {} }));
  });
});

describe('validatePersonalisation (instant feedback; the server re-checks)', () => {
  it('flags a missing required field and passes an optional blank one', () => {
    expect(validatePersonalisation([text, list], {})).toEqual({ 'f-size': 'required' });
    expect(validatePersonalisation([text, list], { 'f-size': '3x5' })).toEqual({});
  });

  it('flags text over the max length and list values that are not options', () => {
    expect(validatePersonalisation([text], { 'f-size': 'x'.repeat(11) })).toEqual({ 'f-size': 'tooLong' });
    expect(validatePersonalisation([list], { 'f-col': 'Green' })).toEqual({ 'f-col': 'invalidOption' });
    expect(validatePersonalisation([list], { 'f-col': 'o2' })).toEqual({});
    expect(validatePersonalisation([list], { 'f-col': 'Red' })).toEqual({});
  });

  it('a product without fields is always valid', () => {
    expect(validatePersonalisation(undefined, { x: 'y' })).toEqual({});
  });
});

describe('display + checkout helpers', () => {
  const product = { personalisations: [text, list] };

  it('describes a line with titles and shows the option label for list answers', () => {
    expect(describeLinePersonalisation(product, { 'f-size': '3x5 ft', 'f-col': 'o2' })).toEqual([
      { id: 'f-size', title: 'Custom size', value: '3x5 ft' },
      { id: 'f-col', title: 'Colour', value: 'Blue' },
    ]);
    expect(describeLinePersonalisation(product, undefined)).toEqual([]);
    // Answers for a field the product no longer has are not shown.
    expect(describeLinePersonalisation(product, { ghost: 'x' })).toEqual([]);
  });

  it('sends answers to the checkout API only when there are any', () => {
    const line = { productId: 'p', variantId: 'v', quantity: 2, addedAt: 'now' };
    expect(toCheckoutLine(line)).toEqual({ productId: 'p', variantId: 'v', quantity: 2 });
    expect(toCheckoutLine({ ...line, personalisation: { a: ' x ' } })).toEqual({ productId: 'p', variantId: 'v', quantity: 2, personalisation: { a: 'x' } });
  });

  it('turns a past order line back into answers for "buy again"', () => {
    expect(personalisationFromOrderLine([{ id: 'f-size', value: '3x5 ft' }, { id: '', value: 'x' }])).toEqual({ 'f-size': '3x5 ft' });
    expect(personalisationFromOrderLine([])).toBeUndefined();
    expect(personalisationFromOrderLine(undefined)).toBeUndefined();
  });
});
