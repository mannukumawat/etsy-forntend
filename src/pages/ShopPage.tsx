import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { SearchX, SlidersHorizontal, X } from 'lucide-react';
import { HeroSlider, type HeroSlide } from '@/components/layout/HeroSlider';
import { ProductGrid, ProductGridSkeleton } from '@/components/product/ProductCard';
import { AttributeOptions, AvailabilityOptions, CategoryOptions, FilterDropdown, FilterPanel, PriceForm } from '@/components/shop/FilterPanel';
import { Button } from '@/components/ui/Button';
import { Drawer } from '@/components/ui/Dialog';
import { EmptyState, ErrorState } from '@/components/ui/Feedback';
import { SelectField } from '@/components/ui/Form';
import { Breadcrumbs } from '@/components/ui/Navigation';
import { CATEGORIES, CATEGORY_BY_SLUG } from '@/data/categories';
import { useAsync } from '@/hooks/useAsync';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { useLanguage, useLocalized } from '@/hooks/useLocale';
import { fetchNavLinks } from '@/api';
import { productService } from '@/services/productService';
import { usePreferences } from '@/store/preferences';
import type { AvailabilityFilter, CategorySlug, Product, SortOption } from '@/types';
import { attributeChipLabel, attributeFilterCount, toggleAttributeValue } from '@/utils/attributes';
import { categoryTrail, childCategories } from '@/utils/categories';
import { formatMoney } from '@/utils/money';
import { activeFilterCount, parseShopState, shopUrl, type ShopState } from '@/utils/shopParams';
import NotFoundPage from './NotFoundPage';

export default function ShopPage() {
  const { t } = useTranslation();
  const loc = useLocalized();
  const lang = useLanguage();
  const { slug } = useParams();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const currency = usePreferences((s) => s.currency);
  const [filtersOpen, setFiltersOpen] = useState(false);

  const state = useMemo(() => parseShopState(params, slug), [params, slug]);
  const listStateKey = JSON.stringify({ ...state, page: 1 });
  const [loadedPage, setLoadedPage] = useState(1);
  const [visibleProducts, setVisibleProducts] = useState<Product[]>([]);
  const loadMoreRef = useRef<HTMLDivElement>(null);

  const { data: apiCategories, isLoading: categoriesLoading } = useAsync('catalog:categories', () => productService.listCategories());
  const category = useMemo(() => {
    if (!slug) return undefined;
    return (apiCategories ?? CATEGORIES).find((c: any) => c.slug === slug) ?? CATEGORY_BY_SLUG[slug];
  }, [slug, apiCategories]);

  // Category tree: a sub-category page shows its parent in the breadcrumb and keeps its siblings as chips.
  const allCategories = apiCategories ?? CATEGORIES;
  const trail = categoryTrail(allCategories, slug);
  const rootCategory = trail[0];
  const subCategories = rootCategory ? childCategories(allCategories, rootCategory.slug) : [];
  const { data: navLinks } = useAsync('nav-links', () => fetchNavLinks());
  const activeNav = state.nav ? navLinks?.find((l) => l.id === state.nav) : undefined;
  const contextName = activeNav ? loc(activeNav.label) : undefined;

  useEffect(() => {
    setLoadedPage(1);
    setVisibleProducts([]);
  }, [listStateKey, currency]);

  const queryKey = `catalog:list:${currency}:${listStateKey}:${loadedPage}`;
  // Plain browse (no search, filter, group, nav link or non-default sort) is
  // served one server page at a time — 12 products per request instead of the
  // whole 200-product catalogue. Anything else keeps the client-side catalogue
  // path, which is the only place price/rating/availability filters, search
  // and sorting can be applied; the infinite scroll, result count and facet
  // counts are identical in both paths.
  const isPlainBrowse =
    !slug &&
    !state.q &&
    state.categories.length === 0 &&
    state.min === undefined &&
    state.max === undefined &&
    !state.rating &&
    state.availability.length === 0 &&
    !state.onSale &&
    !attributeFilterCount(state.attrs) &&
    !state.nav &&
    state.sort === 'featured';
  const { data, isLoading, isError, reload } = useAsync(
    slug && !category ? null : queryKey,
    () =>
      isPlainBrowse
        ? productService.listServerPage({ page: loadedPage })
        : productService.list({
            q: state.q,
            categories: state.categories,
            minPrice: state.min,
            maxPrice: state.max,
            currency,
            minRating: state.rating,
            availability: state.availability,
            onSale: state.onSale,
            attributes: state.attrs,
            navLinkId: state.nav,
            sort: state.sort,
            page: loadedPage,
          }),
    { keepPrevious: true },
  );

  useEffect(() => {
    if (!data || data.page !== loadedPage) return;
    setVisibleProducts((current) => {
      if (loadedPage === 1) return data.items;
      const known = new Set(current.map((product) => product.id));
      return [...current, ...data.items.filter((product) => !known.has(product.id))];
    });
  }, [data, loadedPage]);

  useEffect(() => {
    const node = loadMoreRef.current;
    if (!node || !data || isLoading || loadedPage >= data.pageCount) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) setLoadedPage((page) => Math.min(page + 1, data.pageCount));
      },
      { rootMargin: '500px 0px' },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [data, isLoading, loadedPage]);

  const title = state.q
    ? t('shop.searchTitle', { q: state.q })
    : contextName
      ? contextName
      : category
        ? loc(category.name)
        : t('shop.title');
  useDocumentTitle(title);

  if (slug && !category) {
    if (categoriesLoading) {
      return (
        <div className="container-site py-16">
          <ProductGridSkeleton count={8} />
        </div>
      );
    }
    return <NotFoundPage />;
  }

  const update = (patch: Partial<ShopState>) => {
    navigate(shopUrl({ ...state, page: 1, ...patch }), { preventScrollReset: true });
  };
  const toggle = <T,>(list: T[], value: T) => (list.includes(value) ? list.filter((v) => v !== value) : [...list, value]);

  const fmtMajor = (n: number) => formatMoney(Math.round(n * 100), currency, lang);
  const chips: Array<{ key: string; label: string; onRemove: () => void }> = [];
  if (state.q) chips.push({ key: 'q', label: t('shop.queryChip', { q: state.q }), onRemove: () => update({ q: '' }) });
  state.categories.forEach((c) => {
    const catObj = (apiCategories ?? CATEGORIES).find((x: any) => x.slug === c) ?? CATEGORY_BY_SLUG[c];
    chips.push({
      key: `c-${c}`,
      label: catObj ? loc(catObj.name) : c,
      onRemove: () => update({ categories: state.categories.filter((x) => x !== c) }),
    });
  });
  if (state.min !== undefined || state.max !== undefined) {
    const label =
      state.min !== undefined && state.max !== undefined
        ? t('shop.priceChip', { min: fmtMajor(state.min), max: fmtMajor(state.max) })
        : state.min !== undefined
          ? t('shop.priceMinChip', { min: fmtMajor(state.min) })
          : t('shop.priceMaxChip', { max: fmtMajor(state.max!) });
    chips.push({ key: 'price', label, onRemove: () => update({ min: undefined, max: undefined }) });
  }
  if (state.rating) chips.push({ key: 'rating', label: t('shop.ratingChip', { rating: state.rating }), onRemove: () => update({ rating: undefined }) });
  state.availability.forEach((a) => chips.push({ key: a, label: t(a === 'in_stock' ? 'shop.inStock' : 'shop.outOfStock'), onRemove: () => update({ availability: state.availability.filter((x) => x !== a) }) }));
  if (state.onSale) chips.push({ key: 'onSale', label: t('shop.onSale'), onRemove: () => update({ onSale: undefined }) });
  Object.entries(state.attrs ?? {}).forEach(([attributeId, valueIds]) =>
    valueIds.forEach((valueId) =>
      chips.push({ key: `attr-${attributeId}-${valueId}`, label: attributeChipLabel(attributeId, valueId, data?.facets.attributes, undefined), onRemove: () => update({ attrs: toggleAttributeValue(state.attrs ?? {}, attributeId, valueId) }) }),
    ),
  );

  const clearAll = () =>
    navigate(shopUrl({ q: '', categories: [], availability: [], nav: state.nav, sort: state.sort, page: 1 }), { preventScrollReset: true });
  const filterCount = activeFilterCount(state, true);

  const onToggleCategory = (c: CategorySlug) => update({ categories: toggle(state.categories, c) });
  const onPrice = (min?: number, max?: number) => update({ min, max });
  const onToggleAvailability = (a: AvailabilityFilter) => update({ availability: toggle(state.availability, a) });
  const onToggleAttribute = (attributeId: string, valueId: string) => update({ attrs: toggleAttributeValue(state.attrs ?? {}, attributeId, valueId) });

  const panel = (
    <FilterPanel
      state={state}
      facets={data?.facets}
      currency={currency}
      onToggleCategory={onToggleCategory}
      onPrice={onPrice}
      onToggleAvailability={onToggleAvailability}
      onToggleAttribute={onToggleAttribute}
      hideCategory={!!contextName || !!category}
    />
  );

  const total = data?.total ?? 0;

  const contextSlides: HeroSlide[] =
    (contextName || category) && data
      ? data.items
          .filter((p) => p.images[0]?.src)
          .slice(0, 5)
          .map((p) => ({ image: p.images[0].src }))
      : [];

  const crumbs = [
    { label: t('common.home'), to: '/' },
    ...(category ? [{ label: t('nav.categories', { defaultValue: 'Categories' }), to: '/categories' }] : contextName ? [{ label: t('nav.shop'), to: '/shop' }] : []),
    // Parent category crumb for a sub-category page: Home › Categories › Rugs › Runner.
    ...(trail.length > 1 ? [{ label: loc(trail[0].name), to: `/category/${trail[0].slug}` }] : []),
    { label: category ? loc(category.name) : (contextName ?? t('nav.shop')) },
  ];
  const description = category ? loc(category.description) : '';

  return (
    <div>
      {contextSlides.length > 0 ? (
        <div className="container-site pt-3">
          <HeroSlider
            key={state.nav ?? slug}
            slides={contextSlides}
            autoplayMs={4500}
            compact
            overlay={
              <>
                <Breadcrumbs items={crumbs} tone="light" />
                <h1 className="mt-3 font-serif text-4xl font-semibold text-white drop-shadow-sm lg:text-5xl">{title}</h1>
                {description && <p className="mt-3 max-w-md text-base text-white/85 line-clamp-2">{description}</p>}
              </>
            }
          />
        </div>
      ) : (
        <div className="container-site pt-5 lg:pt-6">
          <Breadcrumbs items={crumbs} />
          <h1 className="mt-2 text-3xl">{title}</h1>
          {description && <p className="mt-1.5 max-w-2xl text-sm text-ink-soft">{description}</p>}
        </div>
      )}

      <div className="container-site mt-8">
        <section aria-labelledby="results-heading" className="min-w-0">
          <div className="sticky top-[112px] z-40 -mx-4 flex min-w-0 flex-col items-stretch gap-3 border-y border-sand-200 bg-ivory-50/95 px-4 py-2.5 backdrop-blur min-[420px]:flex-row min-[420px]:flex-wrap min-[420px]:items-center min-[420px]:justify-between md:relative md:top-auto md:mx-0 md:border-0 md:bg-transparent md:p-0">
            <h2 id="results-heading" className="font-sans text-sm font-medium text-ink-soft" aria-live="polite">
              {data ? t('shop.results', { count: total }) : t('common.loading')}
            </h2>
            <div className="flex min-w-0 max-w-full flex-wrap items-center gap-2">
              <Button variant="outline" size="sm" className="min-w-10 px-2.5 lg:hidden" onClick={() => setFiltersOpen(true)} icon={<SlidersHorizontal className="h-4 w-4" aria-hidden />} aria-label={filterCount ? t('shop.filtersCount', { count: filterCount }) : t('shop.filters')} aria-haspopup="dialog">
                {filterCount ? t('shop.filtersCount', { count: filterCount }) : t('shop.filters')}
              </Button>
              <div className="hidden items-center gap-2 lg:flex">
                {!contextName && !category && (
                  <FilterDropdown label={t('shop.category')} activeCount={state.categories.length}>
                    <div className="max-h-72 overflow-y-auto">
                      <CategoryOptions state={state} facets={data?.facets} onToggleCategory={onToggleCategory} />
                    </div>
                  </FilterDropdown>
                )}
                <FilterDropdown label={t('shop.price', { currency })} activeCount={state.min !== undefined || state.max !== undefined ? 1 : 0}>
                  {(close) => <PriceForm state={state} currency={currency} onPrice={onPrice} onDone={close} />}
                </FilterDropdown>
                <FilterDropdown label={t('shop.availability')} activeCount={state.availability.length}>
                  <AvailabilityOptions state={state} facets={data?.facets} onToggleAvailability={onToggleAvailability} />
                </FilterDropdown>
                {(data?.facets.attributes ?? []).map((facet) => (
                  <FilterDropdown key={facet.id} label={facet.name} activeCount={state.attrs?.[facet.id]?.length ?? 0}>
                    <div className="max-h-72 overflow-y-auto">
                      <AttributeOptions facet={facet} state={state} onToggleAttribute={onToggleAttribute} />
                    </div>
                  </FilterDropdown>
                ))}
                <span className="mx-1 h-6 w-px bg-sand-200" aria-hidden />
              </div>
              <SelectField
                label={t('shop.sortBy')}
                value={state.sort}
                onChange={(e) => update({ sort: e.target.value as SortOption })}
                containerClassName="flex items-center gap-2 [&_.label]:sr-only [&_.label_span]:hidden"
                className="h-10 w-32 max-w-full py-1.5 text-sm sm:w-44"
              >
                {(['featured', 'price_asc', 'price_desc', 'newest'] as const).map((s) => (
                  <option key={s} value={s}>
                    {t(`shop.sort.${s}`)}
                  </option>
                ))}
              </SelectField>
            </div>
          </div>

          {slug && rootCategory && subCategories.length > 0 && (
            <nav className="mt-4 flex flex-wrap items-center gap-2" aria-label={t('shop.subcategories')}>
              {[{ slug: rootCategory.slug, label: t('hub.allIn', { name: loc(rootCategory.name) }), count: data?.facets.categories[rootCategory.slug] }, ...subCategories.map((c) => ({ slug: c.slug, label: loc(c.name), count: data?.facets.categories[c.slug] }))].map((chip) => {
                const selected = chip.slug === slug;
                return (
                  <button
                    key={chip.slug}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => update({ categories: [chip.slug] })}
                    className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-sm font-medium transition-colors ${selected ? 'border-ink bg-ink text-white' : 'border-sand-300 bg-white text-ink hover:border-ink'}`}
                  >
                    {chip.label}
                    {chip.count !== undefined && <span className={`text-xs ${selected ? 'text-white/80' : 'text-ink-muted'}`}>{chip.count}</span>}
                  </button>
                );
              })}
            </nav>
          )}

          {chips.length > 0 && (
            <div className="mt-4 flex flex-wrap items-center gap-2" aria-label={t('shop.activeFilters')} role="group">
              {chips.map((chip) => (
                <button
                  key={chip.key}
                  type="button"
                  onClick={chip.onRemove}
                  className="inline-flex items-center gap-1.5 rounded-full border border-sand-300 bg-white py-1 pl-3 pr-2 text-sm text-ink hover:border-ink"
                  aria-label={t('shop.removeFilter', { label: chip.label })}
                >
                  {chip.label}
                  <X className="h-3.5 w-3.5" aria-hidden />
                </button>
              ))}
              <button type="button" onClick={clearAll} className="px-2 text-sm font-medium text-brand-700 underline underline-offset-2 hover:text-brand-800">
                {t('common.clearAll')}
              </button>
            </div>
          )}

          <div className="mt-6" aria-busy={isLoading}>
            {isError && !data ? (
              <ErrorState body={t('shop.loadError')} onRetry={reload} />
            ) : !data ? (
              <ProductGridSkeleton count={9} columns={3} />
            ) : data.items.length === 0 ? (
              <EmptyState
                icon={<SearchX className="h-7 w-7" aria-hidden />}
                title={t('shop.noResultsTitle')}
                body={
                  <>
                    {state.q && <span className="block">{t('shop.noResultsQuery', { q: state.q })}</span>}
                    {t('shop.noResultsBody')}
                  </>
                }
                actions={
                  <Button variant="outline" onClick={clearAll}>
                    {t('common.clearAll')}
                  </Button>
                }
              />
            ) : (
              <div className={isLoading ? 'opacity-60 transition-opacity' : undefined}>
                <ProductGrid products={visibleProducts.length ? visibleProducts : data.items} columns={3} eagerCount={3} />
                <div ref={loadMoreRef} className="flex min-h-20 items-center justify-center py-6" aria-live="polite">
                  {loadedPage < data.pageCount && (
                    <span className="text-sm text-ink-muted">{t('common.loading', { defaultValue: 'Loading more products…' })}</span>
                  )}
                </div>
              </div>
            )}
          </div>
        </section>
      </div>

      <Drawer
        open={filtersOpen}
        onClose={() => setFiltersOpen(false)}
        title={t('shop.filters')}
        side="left"
        footer={
          <div className="flex gap-2">
            {filterCount > 0 && (
              <Button variant="ghost" onClick={clearAll}>
                {t('common.clearAll')}
              </Button>
            )}
            <Button fullWidth onClick={() => setFiltersOpen(false)}>
              {t('shop.showResults', { count: total })}
            </Button>
          </div>
        }
      >
        {panel}
      </Drawer>
    </div>
  );
}
