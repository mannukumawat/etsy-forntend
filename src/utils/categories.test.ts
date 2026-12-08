import { describe, expect, it } from 'vitest';
import type { Category } from '@/types';
import { buildCategoryTree, categoryScope, categoryTrail, childCategories, topLevelCategories } from './categories';

const cat = (slug: string, parentId: string | null = null): Category => ({
  id: slug,
  slug,
  parentId,
  name: { en: slug },
  description: { en: '' },
  image: { src: '', alt: { en: slug } },
  banner: '',
});

const list = [cat('rugs'), cat('runner', 'rugs'), cat('doormat', 'rugs'), cat('bags'), cat('lost', 'missing')];

describe('category tree helpers', () => {
  it('nests sub-categories under their parent and keeps orphans top-level', () => {
    const tree = buildCategoryTree(list);
    expect(tree.map((n) => n.category.slug)).toEqual(['rugs', 'bags', 'lost']);
    expect(tree[0].children.map((c) => c.slug)).toEqual(['runner', 'doormat']);
    expect(tree[1].children).toEqual([]);
    expect(topLevelCategories(list).map((c) => c.slug)).toEqual(['rugs', 'bags', 'lost']);
  });

  it('finds children and the filter scope of a parent', () => {
    expect(childCategories(list, 'rugs').map((c) => c.slug)).toEqual(['runner', 'doormat']);
    expect(categoryScope(list, 'rugs')).toEqual(['rugs', 'runner', 'doormat']);
    expect(categoryScope(list, 'runner')).toEqual(['runner']);
  });

  it('builds a breadcrumb trail', () => {
    expect(categoryTrail(list, 'runner').map((c) => c.slug)).toEqual(['rugs', 'runner']);
    expect(categoryTrail(list, 'bags').map((c) => c.slug)).toEqual(['bags']);
    expect(categoryTrail(list, 'nope')).toEqual([]);
    expect(categoryTrail(list, undefined)).toEqual([]);
  });
});
