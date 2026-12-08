import { Suspense, useEffect, useRef } from 'react';
import { Outlet, ScrollRestoration, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { CartDrawer } from '@/components/cart/CartDrawer';
import { Footer } from '@/components/layout/Footer';
import { Header } from '@/components/layout/Header';
import { MobileBottomNav } from '@/components/layout/MobileBottomNav';
import { Spinner } from '@/components/ui/Feedback';
import { ToastViewport } from '@/components/ui/Toasts';
import { setUnauthorizedHandler } from '@/api';
import { invalidateQueries, useAsync } from '@/hooks/useAsync';
import { useLocalized } from '@/hooks/useLocale';
import { authService } from '@/services/authService';
import { contentService } from '@/services/contentService';
import { usePreferences } from '@/store/preferences';
import { useAuth } from '@/store/session';
import { useUi } from '@/store/ui';
import { refreshSiteSettings } from '@/store/siteSettings';
import { refreshCatalog } from '@/services/productService';

/** Admin-published announcement when available. */
function AnnouncementBar() {
  const loc = useLocalized();
  const { data: homepage } = useAsync('content:homepage', () => contentService.getHomepage());
  const live = homepage?.content;

  if (!live || !live.announcement.enabled) return null;
  return <div className="bg-ink px-4 py-2 text-center text-xs font-medium text-ivory sm:text-[13px]">{loc(live.announcement.text)}</div>;
}

export function MainLayout() {
  const { t } = useTranslation();
  const { pathname } = useLocation();
  const isFeedbackRoute = /\/account\/orders\/[^/]+\/review\//.test(pathname);
  const isProductRoute = pathname.startsWith('/product/');
  const isCartRoute = pathname === '/cart';
  const isCheckoutRoute = pathname.startsWith('/checkout');
  const hasMobileActionBar = isProductRoute || isCartRoute || isCheckoutRoute || isFeedbackRoute;
  const closeCart = useUi((s) => s.closeCart);
  const setUser = useAuth((s) => s.setUser);
  const signOut = useAuth((s) => s.signOut);
  const toast = useUi((s) => s.toast);

  useEffect(() => closeCart(), [pathname, closeCart]);

  // Regional prices follow the buyer's delivery country: when it changes, drop the cached catalogue and refetch.
  const deliveryCountry = usePreferences((s) => s.deliveryCountry);
  const firstCountry = useRef(true);
  useEffect(() => {
    if (firstCountry.current) { firstCountry.current = false; return; }
    refreshCatalog();
    invalidateQueries('catalog:');
  }, [deliveryCountry]);

  useEffect(() => {
    const refresh = () => {
      refreshCatalog();
      invalidateQueries('catalog:');
      invalidateQueries('content:');
      invalidateQueries('homepage:');
      invalidateQueries('nav');
      void refreshSiteSettings();
    };
    const timer = window.setInterval(refresh, 60_000);
    window.addEventListener('focus', refresh);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('focus', refresh);
    };
  }, []);

  // Restores the signed-in customer from the httpOnly session cookie after a page refresh, and signs
  // the customer out locally (no redirect loop) if the server ever rejects a request as unauthorized.
  useEffect(() => {
    authService
      .me()
      .then((user) => {
        if (user) setUser(user);
      })
      .catch(() => {
        setUser(null);
      })
      .finally(() => {
        useAuth.getState().setHydrated(true);
      });
    setUnauthorizedHandler(() => {
      if (useAuth.getState().user) {
        signOut();
        toast(t('auth.sessionExpired'), 'error');
      }
    });
    return () => setUnauthorizedHandler(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="flex min-h-screen flex-col">
      <a
        href="#main"
        className="sr-only z-[70] rounded-md bg-ink px-4 py-2 text-white focus:not-sr-only focus:fixed focus:left-4 focus:top-4"
      >
        {t('a11y.skipToContent')}
      </a>
      <div className="sticky top-0 z-40">
        <AnnouncementBar />
        <Header />
      </div>
      <main id="main" tabIndex={-1} className={isFeedbackRoute ? 'h-[calc(100dvh-4rem)] min-h-0 flex-none overflow-hidden pb-0 focus:outline-none' : isProductRoute || isCartRoute ? 'flex-1 pb-[calc(6rem+env(safe-area-inset-bottom))] focus:outline-none md:pb-0' : 'flex-1 pb-[calc(5rem+env(safe-area-inset-bottom))] focus:outline-none md:pb-0'}>
        <Suspense fallback={<Spinner className="py-32" />}>
          <Outlet />
        </Suspense>
      </main>
      {hasMobileActionBar ? <div className="hidden md:block"><Footer /></div> : <Footer />}
      {!hasMobileActionBar && <MobileBottomNav />}
      <CartDrawer />
      <ToastViewport />
      <ScrollRestoration />
    </div>
  );
}
