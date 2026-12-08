import type { Category, CategorySlug } from '@/types';

// Categories form a two-level tree: top-level categories and their sub-categories. The API sends a flat
// list where `parentId` is the parent's slug (null/undefined for top-level categories).

export interface CategoryNode<T extends Category = Category> {
  category: T;
  children: T[];
}

/** Top-level categories, each with its sub-categories (list order preserved). Orphans (unknown parent) count as top-level. */
export function buildCategoryTree<T extends Category>(categories: T[]): Array<CategoryNode<T>> {
  const slugs = new Set(categories.map((c) => c.slug));
  const isChild = (c: T) => !!c.parentId && slugs.has(c.parentId);
  return categories
    .filter((c) => !isChild(c))
    .map((category) => ({ category, children: categories.filter((c) => c.parentId === category.slug) }));
}

export function topLevelCategories<T extends Category>(categories: T[]): T[] {
  return buildCategoryTree(categories).map((node) => node.category);
}

export function childCategories<T extends Category>(categories: T[], parentSlug: CategorySlug): T[] {
  return categories.filter((c) => c.parentId === parentSlug);
}

/** A category slug plus the slugs of its sub-categories: what a "Rugs" filter matches. */
export function categoryScope(categories: Category[], slug: CategorySlug): CategorySlug[] {
  return [slug, ...childCategories(categories, slug).map((c) => c.slug)];
}

/** Parent (if any) then the category itself, for breadcrumbs. Empty when the slug is unknown. */
export function categoryTrail<T extends Category>(categories: T[], slug: CategorySlug | undefined): T[] {
  const category = categories.find((c) => c.slug === slug);
  if (!category) return [];
  const parent = category.parentId ? categories.find((c) => c.slug === category.parentId) : undefined;
  return parent ? [parent, category] : [category];
}
