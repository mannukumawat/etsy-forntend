import type { AttributeDef, AttributeFacet, Product } from '@/types';

// Shop attribute filters. In the URL: `attr=<attributeId>:<valueId>,<attributeId>:<valueId2>`.
// Values of the same attribute are OR-ed, different attributes are AND-ed (same rule as the backend).

export type AttributeFilter = Record<string, string[]>;

export function parseAttributeParam(raw: string | null | undefined): AttributeFilter {
  const out: AttributeFilter = {};
  for (const part of String(raw ?? '').split(',')) {
    const at = part.indexOf(':');
    const attributeId = at > 0 ? part.slice(0, at).trim() : '';
    const valueId = at > 0 ? part.slice(at + 1).trim() : '';
    if (!attributeId || !valueId) continue;
    const list = (out[attributeId] ??= []);
    if (!list.includes(valueId)) list.push(valueId);
  }
  return out;
}

export function serializeAttributeParam(filter: AttributeFilter): string {
  return Object.entries(filter)
    .flatMap(([attributeId, values]) => values.map((v) => `${attributeId}:${v}`))
    .join(',');
}

export function attributeFilterCount(filter: AttributeFilter | undefined): number {
  return Object.values(filter ?? {}).reduce((n, v) => n + v.length, 0);
}

/** Adds the value when absent, removes it when present; an attribute without values disappears. */
export function toggleAttributeValue(filter: AttributeFilter, attributeId: string, valueId: string): AttributeFilter {
  const current = filter[attributeId] ?? [];
  const next = current.includes(valueId) ? current.filter((v) => v !== valueId) : [...current, valueId];
  const out: AttributeFilter = { ...filter };
  if (next.length) out[attributeId] = next;
  else delete out[attributeId];
  return out;
}

export function matchesAttributes(product: Pick<Product, 'attributeValueIds'>, filter: AttributeFilter | undefined): boolean {
  const wanted = Object.entries(filter ?? {});
  if (!wanted.length) return true;
  const have = product.attributeValueIds ?? {};
  return wanted.every(([attributeId, values]) => (have[attributeId] ?? []).some((v) => values.includes(v)));
}

/** Facets over `products` (already filtered by everything except the attribute filter): values in use with counts. */
export function buildAttributeFacets(products: Array<Pick<Product, 'attributeValueIds'>>, defs: AttributeDef[]): AttributeFacet[] {
  const counts = new Map<string, number>();
  for (const p of products) {
    for (const [attributeId, values] of Object.entries(p.attributeValueIds ?? {})) {
      for (const v of values) counts.set(`${attributeId}:${v}`, (counts.get(`${attributeId}:${v}`) ?? 0) + 1);
    }
  }
  return defs
    .map((d) => ({
      id: d.id,
      name: d.name,
      inputType: d.inputType,
      values: d.values.map((v) => ({ id: v.id, label: v.label, count: counts.get(`${d.id}:${v.id}`) ?? 0 })).filter((v) => v.count > 0),
    }))
    .filter((d) => d.values.length > 0);
}

/** Label of a value for the active-filter chip ("Shape: Oval"), from the facets or the definitions. */
export function attributeChipLabel(attributeId: string, valueId: string, facets: AttributeFacet[] | undefined, defs: AttributeDef[] | undefined): string {
  const fromFacet = facets?.find((f) => f.id === attributeId);
  if (fromFacet) {
    const v = fromFacet.values.find((x) => x.id === valueId);
    if (v) return `${fromFacet.name}: ${v.label}`;
  }
  const def = defs?.find((d) => d.id === attributeId);
  const v = def?.values.find((x) => x.id === valueId);
  return def && v ? `${def.name}: ${v.label}` : valueId;
}
