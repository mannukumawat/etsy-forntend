import type { CartLine, Product, ProductPersonalisation } from '@/types';

// Personalisation (custom fields on a product). The server re-validates everything at checkout;
// these helpers give the product page instant feedback and keep cart lines apart.

export const PERSONALISATION_DEFAULT_MAX_LENGTH = 256;

/** Trims and strips control characters (newlines are kept for text boxes). */
export function cleanPersonalisationValue(raw: string): string {
  // eslint-disable-next-line no-control-regex
  return raw.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, '').replace(/\r\n?/g, '\n').trim();
}

/** Only the non-blank answers, cleaned. Returns undefined when nothing was answered (keeps cart lines compact). */
export function compactPersonalisation(values: Record<string, string> | undefined): Record<string, string> | undefined {
  if (!values) return undefined;
  const out: Record<string, string> = {};
  for (const [id, raw] of Object.entries(values)) {
    const v = cleanPersonalisationValue(typeof raw === 'string' ? raw : '');
    if (v) out[id] = v;
  }
  return Object.keys(out).length ? out : undefined;
}

/** Stable identity of a set of answers: order-independent, ignores blanks. */
export function personalisationKey(values: Record<string, string> | undefined): string {
  const entries = Object.entries(compactPersonalisation(values) ?? {}).sort(([a], [b]) => a.localeCompare(b));
  return JSON.stringify(entries);
}

/** Identity of a cart line: product + variant + answers. Use as the React key and to merge lines. */
export function cartLineKey(l: Pick<CartLine, 'productId' | 'variantId' | 'personalisation'>): string {
  return `${l.productId}|${l.variantId}|${personalisationKey(l.personalisation)}`;
}

export type PersonalisationErrorCode = 'required' | 'tooLong' | 'invalidOption';

/**
 * Validates answers against the product's fields. Returns fieldId -> error code (empty = valid).
 * A list answer may be an option id or label (the label is what gets stored).
 */
export function validatePersonalisation(
  fields: ProductPersonalisation[] | undefined,
  values: Record<string, string> | undefined,
): Record<string, PersonalisationErrorCode> {
  const errors: Record<string, PersonalisationErrorCode> = {};
  for (const f of fields ?? []) {
    const v = cleanPersonalisationValue(values?.[f.id] ?? '');
    if (!v) {
      if (f.required) errors[f.id] = 'required';
    } else if (f.type === 'list') {
      if (!f.options.some((o) => o.id === v || o.label === v)) errors[f.id] = 'invalidOption';
    } else if (v.length > f.maxLength) {
      errors[f.id] = 'tooLong';
    }
  }
  return errors;
}

/** Title + value pairs of a cart line for display (cart drawer, cart page, checkout summary). */
export function describeLinePersonalisation(product: Pick<Product, 'personalisations'> | undefined, values: Record<string, string> | undefined): Array<{ id: string; title: string; value: string }> {
  const answers = compactPersonalisation(values);
  if (!answers) return [];
  const known = new Map((product?.personalisations ?? []).map((f) => [f.id, f]));
  return Object.entries(answers).map(([id, value]) => {
    const f = known.get(id);
    const shown = f?.type === 'list' ? (f.options.find((o) => o.id === value)?.label ?? value) : value;
    return { id, title: f?.title ?? '', value: shown };
  }).filter((x) => x.title);
}

/** Answers to send/store from a past order line (buy again): fieldId -> value. */
export function personalisationFromOrderLine(entries: Array<{ id: string; value: string }> | undefined): Record<string, string> | undefined {
  if (!entries?.length) return undefined;
  return compactPersonalisation(Object.fromEntries(entries.filter((e) => e.id).map((e) => [e.id, e.value])));
}
