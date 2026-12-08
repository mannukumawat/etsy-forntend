import { useState } from 'react';
import { Link } from 'react-router-dom';
import { HandCoins } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { offersApi } from '@/api';
import type { MyOffer, OfferStatus } from '@/api/offers';
import { Button } from '@/components/ui/Button';
import { EmptyState, ErrorState, Spinner } from '@/components/ui/Feedback';
import { invalidateQueries } from '@/hooks/useAsync';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { useLanguage, useMoney } from '@/hooks/useLocale';
import { useMyOffers } from '@/hooks/useMyOffers';
import { ApiError } from '@/services/api';
import { useUi } from '@/store/ui';
import { cn } from '@/utils/cn';
import { formatDate } from '@/utils/dates';
import { hoursLeft } from '@/utils/offers';

const STATUS_STYLE: Record<OfferStatus, string> = {
  pending: 'bg-amber-50 text-amber-800',
  countered: 'bg-sky-50 text-sky-800',
  accepted: 'bg-emerald-50 text-emerald-800',
  declined: 'bg-red-50 text-red-700',
  withdrawn: 'bg-sand-100 text-ink-muted',
  used: 'bg-emerald-50 text-emerald-800',
  expired: 'bg-sand-100 text-ink-muted',
};

export default function OffersPage() {
  const { t } = useTranslation();
  const lang = useLanguage();
  const money = useMoney();
  const toast = useUi((s) => s.toast);
  useDocumentTitle(t('offers.myOffers', { defaultValue: 'My offers' }));
  const { offers, isLoading, reload } = useMyOffers();
  const [busy, setBusy] = useState<string | null>(null);

  const statusLabel = (s: OfferStatus) => ({
    pending: t('offers.status.pending', { defaultValue: 'Waiting for the seller' }),
    countered: t('offers.status.countered', { defaultValue: 'Counter offer' }),
    accepted: t('offers.status.accepted', { defaultValue: 'Accepted' }),
    declined: t('offers.status.declined', { defaultValue: 'Declined' }),
    withdrawn: t('offers.status.withdrawn', { defaultValue: 'Withdrawn' }),
    used: t('offers.status.used', { defaultValue: 'Used in an order' }),
    expired: t('offers.status.expired', { defaultValue: 'Expired' }),
  })[s];

  const run = async (offer: MyOffer, action: () => Promise<unknown>, done: string) => {
    setBusy(offer.id);
    try {
      await action();
      invalidateQueries('offers:mine');
      toast(done, 'success');
    } catch (e) {
      toast(e instanceof ApiError ? e.message : t('offers.failed', { defaultValue: 'Could not update the offer. Please try again.' }), 'error');
    } finally {
      setBusy(null);
    }
  };

  if (isLoading && !offers) return <Spinner />;
  if (!offers) return <ErrorState onRetry={reload} />;

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold text-ink">{t('offers.myOffers', { defaultValue: 'My offers' })}</h1>
      {offers.length === 0 ? (
        <EmptyState icon={<HandCoins className="h-7 w-7" aria-hidden />} title={t('offers.none', { defaultValue: 'You have not made any offers yet' })} />
      ) : (
        <ul className="divide-y divide-sand-100 rounded-xl border border-sand-200 bg-white">
          {offers.map((o) => {
            const left = hoursLeft(o.expiresAt);
            return (
              <li key={o.id} className="flex flex-wrap items-start gap-4 px-4 py-4">
                {o.imageUrl && <img src={o.imageUrl} alt="" className="h-16 w-16 shrink-0 rounded-lg object-cover" />}
                <div className="min-w-0 flex-1">
                  <Link to={`/product/${o.productSlug}${o.variantId ? `?variant=${o.variantId}` : ''}`} className="font-medium text-ink hover:underline">{o.productName}</Link>
                  {o.variantLabel && <p className="text-sm text-ink-muted">{o.variantLabel}</p>}
                  <p className="mt-1 text-sm text-ink-soft">
                    {t('offers.yourOfferIs', { defaultValue: 'Your offer' })}: <strong>{money.formatBase(o.amount)}</strong>
                    {o.quantity > 1 && <> × {o.quantity}</>}
                    {o.currentPrice !== null && <span className="text-ink-muted"> · {t('offers.currentPrice', { defaultValue: 'Current price' })} {money.formatBase(o.currentPrice)}</span>}
                  </p>
                  {o.status === 'countered' && o.counterAmount !== null && (
                    <p className="mt-1 text-sm font-medium text-sky-800">{t('offers.counterOf', { defaultValue: 'The seller countered with' })} {money.formatBase(o.counterAmount)}</p>
                  )}
                  {o.status === 'accepted' && o.agreedAmount !== null && (
                    <p className="mt-1 text-sm font-medium text-emerald-800">
                      {t('offers.buyAt', { defaultValue: 'Buy at' })} {money.formatBase(o.agreedAmount)} {t('offers.eachWithin', { defaultValue: 'each', count: left })}
                      {left > 0 && <> · {t('offers.hoursLeft', { defaultValue: '{{count}} h left', count: left })}</>}
                    </p>
                  )}
                  <p className="mt-1 text-xs text-ink-muted">{formatDate(o.createdAt, lang)}</p>
                </div>
                <div className="flex shrink-0 flex-col items-end gap-2">
                  <span className={cn('rounded-full px-2.5 py-1 text-xs font-semibold', STATUS_STYLE[o.status])}>{statusLabel(o.status)}</span>
                  <div className="flex flex-wrap justify-end gap-2">
                    {o.status === 'countered' && (
                      <Button size="sm" loading={busy === o.id} onClick={() => void run(o, () => offersApi.acceptCounterOffer(o.id), t('offers.counterAccepted', { defaultValue: 'Counter offer accepted. The price is applied at checkout.' }))}>
                        {t('offers.acceptCounter', { defaultValue: 'Accept counter' })}
                      </Button>
                    )}
                    {o.status === 'accepted' && (
                      <Link to={`/product/${o.productSlug}${o.variantId ? `?variant=${o.variantId}` : ''}`} className="inline-flex"><Button size="sm">{t('offers.buyNow', { defaultValue: 'Buy now' })}</Button></Link>
                    )}
                    {(o.status === 'pending' || o.status === 'countered' || o.status === 'accepted') && (
                      <Button size="sm" variant="ghost" loading={busy === o.id} onClick={() => void run(o, () => offersApi.withdrawOffer(o.id), t('offers.withdrawn', { defaultValue: 'Offer withdrawn.' }))}>
                        {t('offers.withdraw', { defaultValue: 'Withdraw' })}
                      </Button>
                    )}
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
