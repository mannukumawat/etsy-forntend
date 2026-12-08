import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ChevronLeft, ChevronRight, Play } from 'lucide-react';
import { useLocalized } from '@/hooks/useLocale';
import type { ProductImage, ProductVideo } from '@/types';
import { cn } from '@/utils/cn';
import { buildGalleryItems, galleryItemKey } from '@/utils/gallery';
import { PRODUCT_GALLERY_SIZES, PRODUCT_GALLERY_WIDTHS, productImageSrcSet } from '@/utils/images';

export function ProductGallery({ images, videos }: { images: ProductImage[]; videos?: ProductVideo[] }) {
  const { t } = useTranslation();
  const loc = useLocalized();
  const [index, setIndex] = useState(0);
  // Photos and videos share one gallery order (videos sit at their own position among the photos).
  const items = useMemo(() => buildGalleryItems(images, videos), [images, videos]);

  // New variant images -> back to the first slide.
  const signature = items.map((item) => galleryItemKey(item).length).join('|') + (items[0] ? galleryItemKey(items[0]).slice(-40) : '');
  useEffect(() => setIndex(0), [signature]);

  if (!items.length) return null;
  const current = items[Math.min(index, items.length - 1)];
  const currentResponsive = current.kind === 'image' ? productImageSrcSet(current.image.src, PRODUCT_GALLERY_WIDTHS, PRODUCT_GALLERY_SIZES) : null;
  const go = (delta: number) => setIndex((i) => (i + delta + items.length) % items.length);

  return (
    <div className="flex flex-col-reverse gap-2 md:flex-row md:gap-4">
      <ul className="scrollbar-none flex justify-center gap-2 overflow-x-auto px-4 md:w-[72px] md:flex-col md:justify-start md:overflow-visible md:px-0">
        {items.map((item, i) => (
          <li key={galleryItemKey(item)} className="shrink-0">
            <button
              type="button"
              onClick={() => setIndex(i)}
              aria-label={t(item.kind === 'video' ? 'a11y.showVideo' : 'a11y.showImage', { index: i + 1, total: items.length })}
              aria-current={i === index ? 'true' : undefined}
              className={cn(
                'relative block h-2 w-6 overflow-hidden rounded-full border-0 transition-colors md:h-[72px] md:w-[72px] md:rounded-lg md:border-2',
                i === index ? 'border-ink' : 'border-transparent opacity-80 hover:opacity-100',
              )}
            >
              {item.kind === 'image' ? (
                <img src={item.image.src} alt="" width={80} height={80} className="hidden h-full w-full object-cover md:block" loading="lazy" decoding="async" />
              ) : (
                <>
                  {item.video.poster ? <img src={item.video.poster} alt="" width={80} height={80} className="hidden h-full w-full object-cover md:block" loading="lazy" decoding="async" /> : <span className="hidden h-full w-full bg-ink md:block" />}
                  <span className="absolute inset-0 hidden items-center justify-center md:flex" aria-hidden>
                    <span className="flex h-6 w-6 items-center justify-center rounded-full bg-ink/70 text-white"><Play className="h-3 w-3" /></span>
                  </span>
                </>
              )}
            </button>
          </li>
        ))}
      </ul>
      <div className="relative flex-1">
        <div className="aspect-square overflow-hidden bg-sand-100 md:rounded-xl lg:aspect-auto lg:h-[min(66vh,560px)] xl:h-[min(68vh,600px)]">
          {current.kind === 'image' && currentResponsive ? (
            <img key={current.image.src.slice(-60)} src={current.image.src} srcSet={currentResponsive.srcSet} sizes={currentResponsive.sizes} alt={loc(current.image.alt)} width={800} height={800} className="h-full w-full animate-fade-in object-cover" decoding="async" />
          ) : current.kind === 'video' ? (
            // Never autoplay: the shopper presses play. Metadata only, so the page stays light.
            <video key={current.video.src} src={current.video.src} poster={current.video.poster} controls playsInline preload="metadata" className="h-full w-full bg-black object-contain" />
          ) : null}
        </div>
        {items.length > 1 && (
          <>
            <button
              type="button"
              onClick={() => go(-1)}
              aria-label={t('common.previous')}
              className="absolute left-3 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 shadow-sm hover:bg-white"
            >
              <ChevronLeft className="h-5 w-5" aria-hidden />
            </button>
            <button
              type="button"
              onClick={() => go(1)}
              aria-label={t('common.next')}
              className="absolute right-3 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 shadow-sm hover:bg-white"
            >
              <ChevronRight className="h-5 w-5" aria-hidden />
            </button>
            <p className="absolute bottom-3 right-3 rounded-full bg-white/90 px-2.5 py-0.5 text-xs font-medium text-ink" aria-hidden>
              {index + 1} / {items.length}
            </p>
          </>
        )}
      </div>
    </div>
  );
}
