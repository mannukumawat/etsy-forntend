import { useTranslation } from 'react-i18next';
import { useLanguage } from '@/hooks/useLocale';
import type { Order } from '@/types';
import { formatRate, formatMoney, localeFor } from '@/utils/money';
import { TotalsTable } from '../cart/TotalsTable';

export function OrderTotals({ order }: { order: Order }) {
  const { t } = useTranslation();
  const lang = useLanguage();
  const rateEntries = Object.entries(order.rateSnapshot ?? {});
  const hasConversion = rateEntries.some(([, rate]) => typeof rate === 'number' && rate !== 1);
  const pct = new Intl.NumberFormat(localeFor(lang), { style: 'percent', maximumFractionDigits: 1 }).format(order.taxRate);
  return (
    <div>
      <TotalsTable
        totals={order}
        currency={order.currency}
        couponCode={order.couponCode}
        taxLabel={t('order.tax', { rate: pct, defaultValue: `Tax (${pct})` })}
        totalLabel={order.refundedTotal > 0 ? 'Original total' : t('cart.totalCode', { currency: order.currency })}
      />
      {order.refundedTotal > 0 && (
        <div className="mt-3 space-y-2">
          <div className="flex items-center justify-between rounded-lg bg-emerald-50 border border-emerald-200 px-3 py-2 text-sm font-semibold text-emerald-700">
            <span>{t('order.refundedToWallet', { defaultValue: 'Refunded to wallet' })}</span>
            <span>-{formatMoney(order.refundedTotal, order.currency, lang)}</span>
          </div>
          <div className="flex items-center justify-between border-t border-sand-200 pt-3 text-base font-semibold text-ink">
            <span>Net paid</span>
            <span>{formatMoney(Math.max(0, order.total - order.refundedTotal), order.currency, lang)}</span>
          </div>
        </div>
      )}
      {hasConversion && (
        <p className="mt-3 text-xs text-ink-muted">
          {t('order.rateSnapshot', { currency: order.currency, rate: formatRate(order.currency, order.rateSnapshot, lang) })}
        </p>
      )}
    </div>
  );
}
