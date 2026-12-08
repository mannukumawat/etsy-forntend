import { Fragment, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowLeftRight, RotateCcw, RotateCw, Star } from 'lucide-react';
import { useLanguage, useLocalized } from '@/hooks/useLocale';
import type { Order, OrderLine } from '@/types';
import { getMaxQtyPerLine } from '@/config/store';
import { useCart } from '@/store/cart';
import { useUi } from '@/store/ui';
import { formatMoney } from '@/utils/money';
import { cn } from '@/utils/cn';
import { CancelItemPanel } from './actions/CancelItemPanel';
import { ReturnItemPanel } from './actions/ReturnItemPanel';
import { ExchangeItemPanel } from './actions/ExchangeItemPanel';
import { personalisationFromOrderLine } from '@/utils/personalisation';

type LineAction = 'cancel' | 'return' | 'returnReplacement' | 'exchange' | 'exchangeReplacement';

function LineActionPanel({ line, action, order, onClose, onExchangeSubmitted }: {
  line: OrderLine;
  action: LineAction;
  order: Order;
  onClose: () => void;
  onExchangeSubmitted?: (qty: number, reference: string) => void;
}) {
  if (action === 'cancel') return <CancelItemPanel line={line} order={order} onClose={onClose} />;
  if (action === 'return') return <ReturnItemPanel line={line} order={order} onClose={onClose} />;
  if (action === 'returnReplacement') {
    return (
      <ReturnItemPanel
        line={{ ...line, quantity: line.exchangedQty ?? 1, returnedQty: 0, exchangedQty: 0 }}
        order={order}
        onClose={onClose}
        exchangeRef={line.exchangeRef}
        replacementUnitPrice={line.exchangeReplacementUnitPrice ?? undefined}
      />
    );
  }
  if (action === 'exchangeReplacement') {
    return (
      <ExchangeItemPanel
        line={{
          ...line,
          variantId: line.exchangeReplacementVariantId ?? line.variantId,
          unitPrice: line.exchangeReplacementUnitPrice ?? line.unitPrice,
          lineTotal: (line.exchangeReplacementUnitPrice ?? line.unitPrice) * (line.exchangedQty ?? 1),
          quantity: line.exchangedQty ?? 1,
          returnedQty: 0,
          exchangedQty: 0,
        }}
        order={order}
        onClose={onClose}
        sourceExchangeRef={line.exchangeRef}
      />
    );
  }
  return (
    <ExchangeItemPanel
      line={line}
      order={order}
      onClose={onClose}
      onSubmitted={onExchangeSubmitted}
    />
  );
}

/** Items in an order, priced in the order's own currency snapshot. */
export function OrderLines({ order, reviewLinks = false }: { order: Order; reviewLinks?: boolean }) {
  const loc = useLocalized();
  const lang = useLanguage();
  const { t } = useTranslation();
  const [activeAction, setActiveAction] = useState<{ lineId: string; action: LineAction } | null>(null);
  const [submittedExchanges, setSubmittedExchanges] = useState<Record<string, { qty: number; reference: string }>>({});

  const canCancel = order.status === 'placed' || order.status === 'processing';
  const canReturn = order.status === 'delivered';
  const canReview = order.status === 'delivered' || order.status === 'cancelled';

  return (
    <ul className="space-y-3">
      {order.lines.map((l) => {
        const active = activeAction?.lineId === l.id ? activeAction.action : null;
        const cancelledQty: number = l.cancelledQty ?? 0;
        const returnedQty: number = l.returnedQty ?? 0;
        const submittedExchange = submittedExchanges[l.id];
        const exchangedQty: number = Math.max(l.exchangedQty ?? 0, submittedExchange?.qty ?? 0);
        const exchangeRef = submittedExchange?.reference ?? l.exchangeRef;
        const actionableQty = Math.max(0, l.quantity - cancelledQty - returnedQty - exchangedQty);
        const fullyCancelled = cancelledQty >= l.quantity;
        const returnsAllowed: boolean = l.returnsAllowed !== false;
        const exchangeAllowed: boolean = l.exchangeAllowed !== false;
        const replacementDelivered = exchangeRef && ['delivered', 'closed'].includes(l.exchangeStatus ?? '') && l.exchangeReplacementUnitPrice != null;
        return (
          <Fragment key={l.id}>
          <li className={cn('card -mx-4 rounded-none border-x-0 p-4 md:mx-0 md:rounded-2xl md:border-x', fullyCancelled && 'opacity-75')}>
            <div className="flex items-start gap-3 sm:gap-4">
              <img src={l.image.src} alt={loc(l.image.alt)} className="h-16 w-16 shrink-0 rounded-lg border border-sand-200 object-cover sm:h-20 sm:w-20" loading="lazy" />
              <div className="min-w-0 flex-1 text-sm">
                <Link to={`/product/${l.slug}`} className="text-sm font-medium text-ink hover:underline leading-snug">
                  {loc(l.name)}
                </Link>
                {l.variantLabel && <p className="text-xs text-ink-muted mt-0.5">{loc(l.variantLabel)}</p>}
                {(l.personalisation?.length ?? 0) > 0 && (
                  <dl className="mt-1 space-y-0.5 text-xs text-ink-soft" aria-label={t('product.personalisation.label')}>
                    {l.personalisation!.map((p, i) => (
                      <div key={`${p.id}-${i}`} className="flex gap-1">
                        <dt className="shrink-0 font-medium">{p.title}:</dt>
                        <dd className="min-w-0 whitespace-pre-wrap break-words">{p.value}</dd>
                      </div>
                    ))}
                  </dl>
                )}
                <p className="text-xs text-ink-muted mt-0.5">
                  {t('order.qty', { count: l.quantity })} · {formatMoney(l.unitPrice, order.currency, lang)}
                </p>
                {fullyCancelled && (
                  <span className="mt-1.5 inline-flex items-center gap-1 rounded-full bg-red-50 border border-red-200 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-red-700">
                    {t('order.status.cancelled')}
                  </span>
                )}
                {!fullyCancelled && cancelledQty > 0 && (
                  <p className="mt-1 text-xs font-medium text-red-700">
                    {t('order.status.cancelled')} · {cancelledQty}/{l.quantity}
                  </p>
                )}
                {returnedQty > 0 && (
                  <div className="mt-1.5 space-y-1">
                    {l.returnRef ? (
                      <Link
                        to={`/account/returns/${l.returnRef}`}
                        className={cn(
                          'inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide',
                          l.returnStatus === 'refunded'
                            ? 'bg-emerald-50 border-emerald-200 text-emerald-700 hover:bg-emerald-100'
                            : 'bg-amber-50 border-amber-200 text-amber-700 hover:bg-amber-100',
                        )}
                      >
                        <RotateCcw className="h-3 w-3" aria-hidden />
                        {l.returnStatus === 'refunded'
                          ? t('returns.refundCompleted', { count: returnedQty, defaultValue: `${returnedQty} Returned & Refunded` })
                          : t('returns.returnRequested', { count: returnedQty, defaultValue: `${returnedQty} Return requested` })}
                      </Link>
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 border border-amber-200 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-amber-700">
                        {t('returns.returnedQty', { count: returnedQty, defaultValue: `${returnedQty} returned` })}
                      </span>
                    )}
                    {l.returnStatus === 'refunded' && l.returnRefundAmount != null && l.returnRefundAmount > 0 && (
                      <p className="text-[10px] text-emerald-700 font-medium">
                        {t('returns.refundAmount', {
                          amount: formatMoney(l.returnRefundAmount, order.currency, lang),
                          defaultValue: `Refund: ${formatMoney(l.returnRefundAmount, order.currency, lang)}`,
                        })}
                      </p>
                    )}
                  </div>
                )}
                {exchangedQty > 0 && (
                  <div className="mt-1.5">
                    {exchangeRef ? (
                      <Link
                        to={`/account/exchanges/${exchangeRef}`}
                        className="inline-flex items-center gap-1 rounded-full bg-indigo-50 border border-indigo-200 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-indigo-700 hover:bg-indigo-100"
                      >
                        <ArrowLeftRight className="h-3 w-3" aria-hidden />
                        {t('exchange.exchangeRequested', { count: exchangedQty, defaultValue: `${exchangedQty} Exchange requested` })}
                      </Link>
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded-full bg-indigo-50 border border-indigo-200 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-indigo-700">
                        {t('exchange.exchangedQty', { count: exchangedQty, defaultValue: `${exchangedQty} exchanged` })}
                      </span>
                    )}
                  </div>
                )}
              </div>
              <p className="shrink-0 text-sm font-semibold text-ink">{formatMoney(l.lineTotal, order.currency, lang)}</p>
            </div>
            {fullyCancelled && (
              <div className="mt-3 border-t border-sand-200 pt-3">
                <button
                  type="button"
                  onClick={() => {
                    useCart.getState().addItem(l.productId, l.variantId, l.quantity, getMaxQtyPerLine(), personalisationFromOrderLine(l.personalisation));
                    useUi.getState().openCart();
                  }}
                  className="inline-flex items-center gap-1.5 rounded-md border border-brand-600 px-2.5 py-1 text-xs font-semibold text-brand-700 transition-colors hover:bg-brand-50"
                >
                  <RotateCw className="h-3.5 w-3.5" aria-hidden />
                  {t('order.buyAgain', { defaultValue: 'Buy again' })}
                </button>
              </div>
            )}
            {(((canCancel || canReturn) && actionableQty > 0) || (reviewLinks && canReview && l.productId)) && (
              <div className="mt-4 border-t border-sand-200 pt-3">
                <div className="flex flex-wrap items-center gap-2">
                {canCancel && (
                  <button
                    type="button"
                    onClick={() => setActiveAction(active === 'cancel' ? null : { lineId: l.id, action: 'cancel' })}
                    className={cn(
                      'inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-semibold transition-colors',
                      active === 'cancel'
                        ? 'border-ink bg-ink text-white'
                        : 'border-sand-300 bg-white text-ink hover:border-ink',
                    )}
                  >
                    <RotateCcw className="h-3.5 w-3.5" aria-hidden />
                    {t('order.cancelItem')}
                  </button>
                )}
                {canReturn && returnsAllowed && actionableQty > 0 && (
                  <button
                    type="button"
                    onClick={() => setActiveAction(active === 'return' ? null : { lineId: l.id, action: 'return' })}
                    className={cn(
                      'inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-semibold transition-colors',
                      active === 'return'
                        ? 'border-ink bg-ink text-white'
                        : 'border-sand-300 bg-white text-ink hover:border-ink',
                    )}
                  >
                    <RotateCcw className="h-3.5 w-3.5" aria-hidden />
                    {t('order.returnItem')}
                  </button>
                )}
                {canReturn && exchangeAllowed && actionableQty > 0 && (
                  <button
                    type="button"
                    onClick={() => setActiveAction(active === 'exchange' ? null : { lineId: l.id, action: 'exchange' })}
                    className={cn(
                      'inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-semibold transition-colors',
                      active === 'exchange'
                        ? 'border-ink bg-ink text-white'
                        : 'border-sand-300 bg-white text-ink hover:border-ink',
                    )}
                  >
                    <ArrowLeftRight className="h-3.5 w-3.5" aria-hidden />
                    {t('order.exchangeItem')}
                  </button>
                )}
                {canReturn && !returnsAllowed && actionableQty > 0 && (
                  <span className="text-xs text-ink-muted">
                    {t('returns.notAllowed', { defaultValue: 'Returns not accepted for this item' })}
                  </span>
                )}
                {reviewLinks && canReview && l.productId && (
                  <Link to={`/account/orders/${order.id}/review/${l.productId}`} className="inline-flex items-center gap-1.5 rounded-lg border border-sand-300 bg-white px-3 py-2 text-xs font-semibold text-ink">
                    <Star className="h-3.5 w-3.5 text-star" fill="currentColor" strokeWidth={0} />
                    {t('product.reviewThis')}
                  </Link>
                )}
                </div>
              </div>
            )}
            {active && active !== 'returnReplacement' && active !== 'exchangeReplacement' && (
              <LineActionPanel
                line={l}
                action={active}
                order={order}
                onClose={() => setActiveAction(null)}
                onExchangeSubmitted={(qty, reference) => {
                  setSubmittedExchanges((current) => ({
                    ...current,
                    [l.id]: { qty: exchangedQty + qty, reference },
                  }));
                }}
              />
            )}
          </li>
          {replacementDelivered && (
            <li className="card -mx-4 rounded-none border-x-0 border-emerald-200 p-4 md:mx-0 md:rounded-2xl md:border-x">
              <div className="flex items-start gap-3 sm:gap-4">
                <img src={l.image.src} alt={loc(l.image.alt)} className="h-16 w-16 shrink-0 rounded-lg border border-sand-200 object-cover sm:h-20 sm:w-20" loading="lazy" />
                <div className="min-w-0 flex-1 text-sm">
                  <p className="text-[10px] font-semibold uppercase tracking-wide text-emerald-700">Replacement item</p>
                  <Link to={`/account/exchanges/${exchangeRef}`} className="mt-0.5 block text-sm font-medium text-ink hover:underline leading-snug">{loc(l.name)}</Link>
                  <p className="mt-1 text-xs text-ink-muted">Qty {exchangedQty}</p>
                  <span className="mt-1.5 inline-flex rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-emerald-700">Delivered</span>
                </div>
                <p className="shrink-0 text-sm font-semibold text-ink">{formatMoney(l.exchangeReplacementUnitPrice!, order.currency, lang)}</p>
              </div>
              {l.exchangePriceDifference != null && l.exchangePriceDifference < 0 && (
                <div className="mt-3 flex items-center justify-between rounded-lg bg-emerald-50 px-3 py-2 text-xs text-emerald-700">
                  <span>Already refunded price difference</span>
                  <span className="font-semibold">{formatMoney(Math.abs(l.exchangePriceDifference), order.currency, lang)}</span>
                </div>
              )}
              <div className="mt-3 border-t border-sand-200 pt-3">
                <button type="button" onClick={() => setActiveAction(active === 'returnReplacement' ? null : { lineId: l.id, action: 'returnReplacement' })}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-sand-300 bg-white px-3 py-2 text-xs font-semibold text-ink hover:border-ink">
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden /> Return replacement
                </button>
                <button type="button" onClick={() => setActiveAction(active === 'exchangeReplacement' ? null : { lineId: l.id, action: 'exchangeReplacement' })}
                  className="ml-2 inline-flex items-center gap-1.5 rounded-lg border border-sand-300 bg-white px-3 py-2 text-xs font-semibold text-ink hover:border-ink">
                  <ArrowLeftRight className="h-3.5 w-3.5" aria-hidden /> Exchange again
                </button>
              </div>
              {(active === 'returnReplacement' || active === 'exchangeReplacement') && (
                <LineActionPanel line={l} action={active} order={order} onClose={() => setActiveAction(null)} />
              )}
            </li>
          )}
          </Fragment>
        );
      })}
    </ul>
  );
}
