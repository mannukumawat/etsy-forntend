import { useEffect, useRef, useState, useCallback, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { ArrowRight, ChevronLeft, ChevronRight, Pause, Play, Sparkles } from 'lucide-react';
import { ButtonLink } from '@/components/ui/Button';
import { cn } from '@/utils/cn';

export interface HeroSlide {
  image: string;
  badge?: string;
  title?: string;
  subtitle?: string;
  ctaLabel?: string;
  ctaHref?: string;
  secondaryLabel?: string;
  secondaryHref?: string;
}

interface HeroSliderProps {
  slides: HeroSlide[];
  autoplayMs?: number;
  compact?: boolean;
  /** Makes the banner itself the CTA and hides the rendered CTA buttons. */
  linkWholeSlide?: boolean;
  /** Fixed content shown above every slide (e.g. page title). */
  overlay?: ReactNode;
}

export function HeroSlider({ slides, autoplayMs = 5000, compact = false, linkWholeSlide = false, overlay }: HeroSliderProps) {
  const { t } = useTranslation();
  const [current, setCurrent] = useState(0);
  if (current >= slides.length && slides.length > 0) setCurrent(0);
  const [prev3d, setPrev3d] = useState<number | null>(null);
  const [dir, setDir] = useState<'next' | 'prev'>('next');
  const [paused, setPaused] = useState(false);
  const [userPaused, setUserPaused] = useState(
    () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches,
  );
  const autoplaying = !paused && !userPaused && slides.length > 1;
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const touchStartX = useRef<number | null>(null);

  const go = useCallback(
    (index: number, direction: 'next' | 'prev' = 'next') => {
      const next = ((index % slides.length) + slides.length) % slides.length;
      setDir(direction);
      setPrev3d(current);
      setCurrent(next);
      setTimeout(() => setPrev3d(null), 700);
    },
    [current, slides.length],
  );

  const goPrev = useCallback(() => go(current - 1, 'prev'), [current, go]);
  const goNext = useCallback(() => go(current + 1, 'next'), [current, go]);

  useEffect(() => {
    if (!autoplaying) return;
    timerRef.current = setTimeout(() => go(current + 1, 'next'), autoplayMs);
    return () => { if (timerRef.current) clearTimeout(timerRef.current); };
  }, [current, autoplaying, autoplayMs, go]);

  useEffect(() => {
    const el = trackRef.current;
    if (!el) return;
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft') goPrev();
      if (e.key === 'ArrowRight') goNext();
    };
    el.addEventListener('keydown', handler);
    return () => el.removeEventListener('keydown', handler);
  }, [goPrev, goNext]);

  const onTouchStart = (e: React.TouchEvent) => { touchStartX.current = e.touches[0].clientX; };
  const onTouchEnd = (e: React.TouchEvent) => {
    if (touchStartX.current === null) return;
    const delta = e.changedTouches[0].clientX - touchStartX.current;
    if (Math.abs(delta) > 40) delta < 0 ? goNext() : goPrev();
    touchStartX.current = null;
  };

  if (!slides.length) return null;

  return (
    <>
      <style>{`
        @keyframes slide3d-enter-next {
          from { opacity: 0; transform: perspective(1200px) rotateY(-12deg) scale(0.92) translateX(6%); }
          to   { opacity: 1; transform: perspective(1200px) rotateY(0deg)   scale(1)    translateX(0); }
        }
        @keyframes slide3d-enter-prev {
          from { opacity: 0; transform: perspective(1200px) rotateY(12deg)  scale(0.92) translateX(-6%); }
          to   { opacity: 1; transform: perspective(1200px) rotateY(0deg)   scale(1)    translateX(0); }
        }
        @keyframes slide3d-exit-next {
          from { opacity: 1; transform: perspective(1200px) rotateY(0deg)  scale(1)    translateX(0); }
          to   { opacity: 0; transform: perspective(1200px) rotateY(10deg) scale(0.94) translateX(-4%); }
        }
        @keyframes slide3d-exit-prev {
          from { opacity: 1; transform: perspective(1200px) rotateY(0deg)   scale(1)    translateX(0); }
          to   { opacity: 0; transform: perspective(1200px) rotateY(-10deg) scale(0.94) translateX(4%); }
        }
        @keyframes hero-text-in {
          from { opacity: 0; transform: translateY(22px); }
          to   { opacity: 1; transform: translateY(0); }
        }
        @keyframes slider-progress {
          from { width: 0; }
          to   { width: 100%; }
        }
        .slide-enter-next { animation: slide3d-enter-next 0.7s cubic-bezier(0.25,0.46,0.45,0.94) forwards; }
        .slide-enter-prev { animation: slide3d-enter-prev 0.7s cubic-bezier(0.25,0.46,0.45,0.94) forwards; }
        .slide-exit-next  { animation: slide3d-exit-next  0.65s cubic-bezier(0.55,0,1,0.45) forwards; }
        .slide-exit-prev  { animation: slide3d-exit-prev  0.65s cubic-bezier(0.55,0,1,0.45) forwards; }
        .hero-text-in     { animation: hero-text-in 0.6s 0.25s cubic-bezier(0.25,0.46,0.45,0.94) both; }
        .hero-text-in-delay { animation: hero-text-in 0.6s 0.4s cubic-bezier(0.25,0.46,0.45,0.94) both; }
        @keyframes slide-fade-in  { from { opacity: 0; } to { opacity: 1; } }
        @keyframes slide-fade-out { from { opacity: 1; } to { opacity: 0; } }
        @media (prefers-reduced-motion: reduce) {
          .slide-enter-next, .slide-enter-prev { animation: slide-fade-in 0.2s linear forwards; }
          .slide-exit-next, .slide-exit-prev { animation: slide-fade-out 0.2s linear forwards; }
          .hero-text-in, .hero-text-in-delay, .hero-text-in-btn { animation: none; }
        }
        .hero-text-in-btn   { animation: hero-text-in 0.6s 0.55s cubic-bezier(0.25,0.46,0.45,0.94) both; }
      `}</style>

      <div
        ref={trackRef}
        className="relative overflow-hidden rounded-2xl bg-sand-200"
        style={{ perspective: '1200px' }}
        aria-roledescription="carousel"
        aria-label="Featured banners"
        aria-live={autoplaying ? 'off' : 'polite'}
        tabIndex={0}
        onMouseEnter={() => setPaused(true)}
        onMouseLeave={() => setPaused(false)}
        onFocus={() => setPaused(true)}
        onBlur={() => setPaused(false)}
        onTouchStart={onTouchStart}
        onTouchEnd={onTouchEnd}
      >
        <div className={compact ? 'relative min-h-[280px] min-[390px]:min-h-[300px] sm:min-h-[320px] lg:min-h-[400px]' : 'relative min-h-[320px] min-[390px]:min-h-[360px] sm:min-h-[430px] lg:min-h-[540px]'}>
          {slides.map((slide, i) => {
            const isActive = i === current;
            const isExiting = i === prev3d;
            if (!isActive && !isExiting) return null;
            return (
              <div
                key={i}
                role="group"
                aria-roledescription="slide"
                aria-label={`${i + 1} of ${slides.length}`}
                aria-hidden={!isActive}
                className={cn(
                  'absolute inset-0',
                  isActive  && dir === 'next' ? 'z-10 slide-enter-next' : '',
                  isActive  && dir === 'prev' ? 'z-10 slide-enter-prev' : '',
                  isExiting && dir === 'next' ? 'z-0  slide-exit-next'  : '',
                  isExiting && dir === 'prev' ? 'z-0  slide-exit-prev'  : '',
                )}
              >
                {linkWholeSlide && slide.ctaHref && (
                  slide.ctaHref.startsWith('/') ? (
                    <Link
                      to={slide.ctaHref}
                      aria-label={slide.title ? `View ${slide.title}` : 'View featured product'}
                      className="absolute inset-0 z-[5] rounded-2xl focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-white"
                    />
                  ) : (
                    <a
                      href={slide.ctaHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={slide.title ? `View ${slide.title}` : 'View featured product'}
                      className="absolute inset-0 z-[5] rounded-2xl focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-white"
                    />
                  )
                )}
                <img
                  src={slide.image}
                  alt=""
                  width={1600}
                  height={760}
                  {...(i === 0 ? { fetchPriority: 'high' } : { loading: 'lazy' })}
                  className="absolute inset-0 h-full w-full object-cover object-[78%_center] lg:object-right"
                />
                <div className="absolute inset-0 bg-gradient-to-b from-black/55 via-black/30 to-transparent md:bg-gradient-to-r md:from-black/60 md:via-black/30 md:to-transparent" aria-hidden />
                {isActive && (slide.title || slide.badge) && (
                  <div className="relative flex h-full min-w-0 flex-col justify-center px-5 py-8 min-[390px]:px-7 sm:px-14 lg:px-20">
                    {slide.badge && (
                      <div className="hero-text-in mb-3 inline-flex max-w-full items-center gap-1.5 self-start rounded-full border border-white/30 bg-white/20 px-3 py-1 text-[10px] font-semibold tracking-wide text-white shadow-xs backdrop-blur-md sm:mb-4 sm:gap-2 sm:px-3.5 sm:text-xs">
                        <Sparkles className="h-3.5 w-3.5 text-amber-300" aria-hidden />
                        <span className="truncate">{slide.badge}</span>
                      </div>
                    )}
                    {slide.title && (
                      <h2 className={cn('hero-text-in max-w-xl font-serif font-semibold leading-[1.1] text-white drop-shadow-sm line-clamp-3', compact ? 'text-2xl min-[390px]:text-3xl lg:text-4xl' : 'text-2xl min-[390px]:text-[28px] sm:text-4xl lg:text-6xl')}>{slide.title}</h2>
                    )}
                    {slide.subtitle && (
                      <p className="hero-text-in-delay mt-3 max-w-md text-sm text-white/85 line-clamp-2 sm:mt-4 sm:text-base lg:text-lg">{slide.subtitle}</p>
                    )}
                    {!linkWholeSlide && <div className="hero-text-in-btn mt-5 flex min-w-0 flex-col items-start gap-2 min-[420px]:flex-row min-[420px]:flex-wrap min-[420px]:gap-3 sm:mt-7">
                      {slide.ctaHref && slide.ctaLabel && (
                        <ButtonLink to={slide.ctaHref} size="lg" className="!bg-white !text-gray-900 hover:!bg-sand-100 shadow-md font-semibold">
                          {slide.ctaLabel} <ArrowRight className="h-4 w-4" aria-hidden />
                        </ButtonLink>
                      )}
                      {slide.secondaryLabel && slide.secondaryHref && (
                        <ButtonLink to={slide.secondaryHref} size="lg" variant="ghost" className="border border-white/50 text-white hover:bg-white/15 backdrop-blur">
                          {slide.secondaryLabel}
                        </ButtonLink>
                      )}
                    </div>}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {overlay && (
          <div className="pointer-events-none absolute inset-y-0 left-0 z-20 flex max-w-2xl flex-col justify-center px-7 min-[390px]:pl-9 min-[390px]:pr-6 sm:pl-16 lg:pl-20 [&_a]:pointer-events-auto">
            <div className="hero-text-in">{overlay}</div>
          </div>
        )}

        {slides.length > 1 && (
          <>
            <button onClick={goPrev} aria-label={t('a11y.previousSlide')} className="absolute left-1.5 top-1/2 z-20 -translate-y-1/2 rounded-full bg-white/20 p-1.5 text-white backdrop-blur transition hover:bg-white/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white sm:left-4 sm:p-2.5">
              <ChevronLeft className="h-5 w-5" />
            </button>
            <button onClick={goNext} aria-label={t('a11y.nextSlide')} className="absolute right-1.5 top-1/2 z-20 -translate-y-1/2 rounded-full bg-white/20 p-1.5 text-white backdrop-blur transition hover:bg-white/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white sm:right-4 sm:p-2.5">
              <ChevronRight className="h-5 w-5" />
            </button>
          </>
        )}

        {slides.length > 1 && (
          <div className="absolute bottom-3 left-1/2 z-20 flex -translate-x-1/2 items-center">
            <div className="flex items-center gap-0.5" role="tablist" aria-label={t('a11y.slideIndicators')}>
            {slides.map((_, i) => (
              <button
                key={i}
                type="button"
                role="tab"
                aria-selected={i === current}
                aria-label={t('a11y.goToSlide', { index: i + 1 })}
                onClick={() => go(i, i > current ? 'next' : 'prev')}
                className="group flex h-6 min-w-6 items-center justify-center focus-visible:outline-none"
              >
                <span
                  className={cn(
                    'block h-1.5 rounded-full transition-all duration-300 group-focus-visible:ring-2 group-focus-visible:ring-white group-focus-visible:ring-offset-1 group-focus-visible:ring-offset-black/40',
                    i === current ? 'w-7 bg-white' : 'w-1.5 bg-white/50 group-hover:bg-white/80',
                  )}
                />
              </button>
            ))}
            </div>
            <button
              type="button"
              onClick={() => setUserPaused((v) => !v)}
              aria-label={userPaused ? t('a11y.playSlideshow', { defaultValue: 'Start slideshow' }) : t('a11y.pauseSlideshow', { defaultValue: 'Pause slideshow' })}
              className="ml-2 flex h-6 w-6 items-center justify-center rounded-full bg-white/25 text-white backdrop-blur transition hover:bg-white/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
            >
              {userPaused ? <Play className="h-3 w-3" aria-hidden /> : <Pause className="h-3 w-3" aria-hidden />}
            </button>
          </div>
        )}

        {autoplaying && (
          <div
            key={`${current}-progress`}
            className="absolute bottom-0 left-0 z-20 h-0.5 bg-white/60"
            style={{ animation: `slider-progress ${autoplayMs}ms linear forwards` }}
            aria-hidden
          />
        )}
      </div>
    </>
  );
}
