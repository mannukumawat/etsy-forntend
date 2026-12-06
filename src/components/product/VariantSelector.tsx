import { useTranslation } from 'react-i18next';
import { ChevronDown } from 'lucide-react';
import { useLocalized } from '@/hooks/useLocale';
import type { Product } from '@/types';
import { cn } from '@/utils/cn';
import { isValueInStock, type Selection } from '@/utils/variants';
import { FieldError } from '../ui/Form';

interface VariantSelectorProps {
  product: Product;
  selection: Selection;
  onChange: (optionId: string, valueId: string) => void;
  /** Option ids that must be chosen before adding to cart. */
  missing?: string[];
  idPrefix?: string;
}

/** Every option (preset or custom) renders as a native dropdown. */
export function VariantSelector({ product, selection, onChange, missing = [], idPrefix = 'opt' }: VariantSelectorProps) {
  const { t } = useTranslation();
  const loc = useLocalized();

  return (
    <div className="space-y-5">
      {product.options.map((option) => {
        const selected = option.values.find((v) => v.id === selection[option.id]);
        const optionName = loc(option.name);
        const isMissing = missing.includes(option.id);
        const errorId = `${idPrefix}-${option.id}-error`;
        return (
          <fieldset key={option.id} id={`${idPrefix}-${option.id}`} aria-describedby={isMissing ? errorId : undefined} tabIndex={-1} className="focus:outline-none">
            <legend className="mb-2 text-sm font-medium text-ink">
              {optionName}:{' '}
              <span className={cn('font-normal', selected ? 'text-ink-soft' : 'text-ink-muted')}>
                {selected ? loc(selected.label) : t('product.selectOption', { option: optionName.toLowerCase() })}
              </span>
            </legend>
            <div className="relative">
                <label htmlFor={`${idPrefix}-${option.id}-select`} className="sr-only">
                  {optionName}
                </label>
                <select
                  id={`${idPrefix}-${option.id}-select`}
                  value={selection[option.id] ?? ''}
                  onChange={(e) => onChange(option.id, e.target.value)}
                  aria-invalid={isMissing || undefined}
                  className={cn(
                    'h-12 w-full cursor-pointer appearance-none rounded-lg border bg-white pl-4 pr-10 text-[14px] text-ink transition-colors focus:outline-none focus:ring-2 focus:ring-brand-600/25',
                    isMissing ? 'border-red-500' : 'border-sand-300 hover:border-ink focus:border-ink',
                  )}
                >
                  <option value="" disabled>
                    {t('product.selectOption', { option: optionName.toLowerCase() })}
                  </option>
                  {option.values.map((value) => {
                    const label = loc(value.label);
                    const inStock = isValueInStock(product, selection, option.id, value.id);
                    return (
                      <option key={value.id} value={value.id}>
                        {inStock ? label : `${label} — ${t('common.soldOut')}`}
                      </option>
                    );
                  })}
                </select>
                <ChevronDown className="pointer-events-none absolute right-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-ink-muted" aria-hidden />
            </div>
            {isMissing && <FieldError id={errorId} message={t('product.chooseOption', { option: optionName.toLowerCase() })} />}
          </fieldset>
        );
      })}
    </div>
  );
}
