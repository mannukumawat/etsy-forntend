import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { offersApi } from '@/api';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Dialog';
import { SelectField, TextField, TextareaField } from '@/components/ui/Form';
import { invalidateQueries } from '@/hooks/useAsync';
import { useMoney } from '@/hooks/useLocale';
import { ApiError } from '@/services/api';
import { useUi } from '@/store/ui';
import type { Product, ProductVariant } from '@/types';
import { majorToBaseMinor } from '@/utils/money';
import { MAX_OFFER_MESSAGE, MAX_OFFER_QUANTITY, checkOfferAmount, minOfferFor } from '@/utils/offers';
import { effectivePrice } from '@/utils/variants';

/** "Make an offer" dialog. The buyer types an amount in their display currency; it is sent in USD (base) minor units. */
export function MakeOfferModal({ product, variant, open, onClose }: { product: Product; variant: ProductVariant; open: boolean; onClose: () => void }) {
  const { t } = useTranslation();
  const money = useMoney();
  const toast = useUi((s) => s.toast);
  const [amountText, setAmountText] = useState('');
  const [quantity, setQuantity] = useState(1);
  const [message, setMessage] = useState('');
  const [sending, setSending] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);

  const currentBase = effectivePrice(variant);
  const minBase = minOfferFor(currentBase);
  const amountBase = useMemo(() => {
    const major = Number(amountText);
    return amountText.trim() === '' || !Number.isFinite(major) ? null : majorToBaseMinor(major, money.currency, money.snapshot);
  }, [amountText, money.currency, money.snapshot]);
  const problem = amountBase === null ? null : checkOfferAmount(amountBase, currentBase);
  const errorText =
    problem === 'notBelowPrice' ? t('offers.errNotBelow', { defaultValue: 'Your offer must be lower than the current price.' })
    : problem === 'tooLow' ? t('offers.errTooLow', { defaultValue: 'Offers must be at least half of the current price.' })
    : problem === 'invalid' ? t('offers.errInvalid', { defaultValue: 'Enter a valid amount.' })
    : undefined;
  const maxQty = Math.max(1, Math.min(MAX_OFFER_QUANTITY, variant.stock));

  const send = async () => {
    if (amountBase === null || problem) return;
    setSending(true);
    setServerError(null);
    try {
      await offersApi.createOffer({ productId: product.id, variantId: variant.id, quantity, amount: amountBase, message: message.trim() });
      invalidateQueries('offers:mine');
      toast(t('offers.sent', { defaultValue: 'Offer sent. You will hear back within 48 hours.' }), 'success');
      onClose();
    } catch (e) {
      setServerError(e instanceof ApiError ? e.message : t('offers.failed', { defaultValue: 'Could not send your offer. Please try again.' }));
    } finally {
      setSending(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={t('offers.makeOffer', { defaultValue: 'Make an offer' })}
      footer={(
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={onClose}>{t('common.cancel', { defaultValue: 'Cancel' })}</Button>
          <Button onClick={() => void send()} disabled={amountBase === null || !!problem} loading={sending}>{t('offers.sendOffer', { defaultValue: 'Send offer' })}</Button>
        </div>
      )}
    >
      <div className="space-y-4">
        <p className="text-sm text-ink-soft">
          {t('offers.currentPrice', { defaultValue: 'Current price' })}: <strong className="text-ink">{money.formatBase(currentBase)}</strong>
          {' · '}
          {t('offers.minimum', { defaultValue: 'Minimum offer' })}: <strong className="text-ink">{money.formatBase(minBase)}</strong>
        </p>
        <TextField
          label={t('offers.yourOffer', { defaultValue: 'Your offer (per item)' })}
          type="number"
          inputMode="decimal"
          min={0}
          step="0.01"
          value={amountText}
          onChange={(e) => setAmountText(e.target.value)}
          error={errorText}
          hint={money.currency}
        />
        {maxQty > 1 && (
          <SelectField label={t('offers.quantity', { defaultValue: 'Quantity' })} value={quantity} onChange={(e) => setQuantity(Number(e.target.value))}>
            {Array.from({ length: maxQty }, (_, i) => i + 1).map((n) => <option key={n} value={n}>{n}</option>)}
          </SelectField>
        )}
        <TextareaField
          label={t('offers.message', { defaultValue: 'Message to the seller (optional)' })}
          rows={3}
          maxLength={MAX_OFFER_MESSAGE}
          value={message}
          onChange={(e) => setMessage(e.target.value)}
        />
        <p className="text-xs text-ink-muted">{t('offers.howItWorks', { defaultValue: 'If the seller accepts, the price is applied automatically when you check out, for 48 hours.' })}</p>
        {serverError && <p role="alert" className="text-sm text-red-700">{serverError}</p>}
      </div>
    </Modal>
  );
}
