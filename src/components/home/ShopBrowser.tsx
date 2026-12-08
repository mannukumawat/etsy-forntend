import { useMemo, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Search } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { ProductGrid, ProductGridSkeleton } from '@/components/product/ProductCard';
import { useAsync } from '@/hooks/useAsync';
import { useLocalized } from '@/hooks/useLocale';
import { productService } from '@/services/productService';
import { categoryScope, topLevelCategories } from '@/utils/categories';
import { cn } from '@/utils/cn';

const SHOWN = 12;

/**
 * Etsy shop-page style browser on the homepage: categories with item counts on the left
 * (All, On sale, every top-level category), the matching items on the right. On phones the
 * categories become a horizontal chip row above the grid.
 */
export function ShopBrowser() {
  const { t } = useTranslation();
  const loc = useLocalized();
  const navigate = useNavigate();
  const [active, setActive] = useState<string>('all');
  const [q, setQ] = useState('');
  const { data: products, isLoading } = useAsync('catalog:products:all', () => productService.preloadCatalog());
  const { data: cats } = useAsync('catalog:categories:counts', () => productService.getCategoriesWithCounts());

  const all = products ?? [];
  const onSale = useMemo(() => all.filter((p) => p.salePrice != null || (p.percentOff ?? 0) > 0), [all]);
  const tops = useMemo(() => topLevelCategories(cats ?? []).filter((c) => c.count > 0), [cats]);

  const items = useMemo(() => {
    if (active === 'all') return all;
    if (active === 'sale') return onSale;
    const scope = new Set(categoryScope(cats ?? [], active));
    return all.filter((p) => p.categoryId && scope.has(p.categoryId));
  }, [active, all, onSale, cats]);

  const viewAllHref = active === 'all' ? '/shop' : active === 'sale' ? '/shop?onSale=true' : `/category/${active}`;
  const activeLabel =
    active === 'all' ? t('home.featuredItems', { defaultValue: 'Featured items' })
    : active === 'sale' ? t('home.onSale', { defaultValue: 'On sale' })
    : loc(tops.find((c) => c.id === active)?.name ?? { en: '' });

  const rows: Array<{ id: string; label: string; count: number }> = [
    { id: 'all', label: t('common.all', { defaultValue: 'All' }), count: all.length },
    ...(onSale.length ? [{ id: 'sale', label: t('home.onSale', { defaultValue: 'On sale' }), count: onSale.length }] : []),
    ...tops.map((c) => ({ id: c.id, label: loc(c.name), count: c.count })),
  ];

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (q.trim()) navigate(`/shop?q=${encodeURIComponent(q.trim())}`);
  };

  return (
    <section className="container-site border-t border-sand-200 py-10 sm:py-14" aria-label={t('home.shopBrowser', { defaultValue: 'Browse the shop' })}>
      <div className="grid gap-6 md:grid-cols-[15rem_minmax(0,1fr)] lg:gap-10">
        {/* Category list (desktop) / chips (mobile) */}
        <nav aria-label={t('home.categories', { defaultValue: 'Categories' })} className="md:sticky md:top-24 md:self-start">
          <ul className="flex gap-2 overflow-x-auto pb-1 md:block md:space-y-0 md:overflow-visible md:border-r md:border-sand-200 md:pb-0 md:pr-4">
            {rows.map((r) => (
              <li key={r.id} className="shrink-0">
                <button
                  type="button"
                  onClick={() => setActive(r.id)}
                  aria-pressed={active === r.id}
                  className={cn(
                    'flex w-full items-center justify-between gap-4 rounded-full border px-3.5 py-1.5 text-left text-[15px] transition md:text-sm md:rounded-none md:border-0 md:border-l-2 md:px-3 md:py-2.5',
                    active === r.id ? 'border-ink bg-ink text-white md:border-l-ink md:bg-transparent md:font-semibold md:text-ink' : 'border-sand-300 text-ink-soft hover:text-ink md:border-l-transparent',
                  )}
                >
                  <span className="whitespace-nowrap md:min-w-0 md:whitespace-normal md:break-words">{r.label}</span>
                  <span className={cn('shrink-0 text-xs', active === r.id ? 'md:text-ink-muted' : 'text-ink-muted')}>{r.count}</span>
                </button>
              </li>
            ))}
          </ul>
        </nav>

        <div className="min-w-0">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-serif text-xl font-semibold text-ink sm:text-2xl">{activeLabel}</h2>
            <form onSubmit={submit} className="relative w-full sm:w-72" role="search">
              <input
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder={t('home.searchAll', { count: all.length, defaultValue: `Search all ${all.length} items` })}
                aria-label={t('home.searchAll', { count: all.length, defaultValue: `Search all ${all.length} items` })}
                className="h-10 w-full rounded-full border border-sand-300 bg-white pl-4 pr-10 text-sm focus:border-ink focus:outline-none"
              />
              <button type="submit" aria-label={t('common.search', { defaultValue: 'Search' })} className="absolute right-3 top-1/2 -translate-y-1/2 text-ink-muted">
                <Search className="h-4 w-4" aria-hidden />
              </button>
            </form>
          </div>
          {isLoading && !products ? (
            <ProductGridSkeleton count={8} columns="shop" />
          ) : items.length ? (
            <ProductGrid products={items.slice(0, SHOWN)} columns="shop" />
          ) : (
            <p className="py-10 text-center text-sm text-ink-muted">{t('home.noItems', { defaultValue: 'No items here yet.' })}</p>
          )}
          {items.length > SHOWN && (
            <div className="mt-6 text-center">
              <Link to={viewAllHref} className="inline-flex items-center rounded-full border border-ink px-5 py-2 text-sm font-semibold text-ink hover:bg-ink hover:text-white">
                {t('common.viewAll', { defaultValue: 'View all' })} ({items.length})
              </Link>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
