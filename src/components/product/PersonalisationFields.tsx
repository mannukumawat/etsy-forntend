import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ChevronDown } from 'lucide-react';
import type { ProductPersonalisation } from '@/types';
import { cn } from '@/utils/cn';
import type { PersonalisationErrorCode } from '@/utils/personalisation';
import { AlertCircle } from 'lucide-react';

interface Props {
  fields: ProductPersonalisation[];
  values: Record<string, string>;
  errors: Record<string, PersonalisationErrorCode>;
  onChange: (fieldId: string, value: string) => void;
  /** Open the section from the start (e.g. when a field is required). */
  open: boolean;
  onToggle: () => void;
  idPrefix?: string;
}

/** Collapsible "Add personalisation" section on the product page: a text box or a dropdown per owner-defined field. */
export function PersonalisationFields({ fields, values, errors, onChange, open, onToggle, idPrefix = 'pers' }: Props) {
  const { t } = useTranslation();
  const panelId = `${idPrefix}-panel`;
  const hasErrors = Object.keys(errors).length > 0;

  return (
    <section aria-label={t('product.personalisation.label')} className="rounded-lg border border-sand-200">
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={open}
        aria-controls={panelId}
        className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left text-sm font-semibold text-ink"
      >
        <span>
          {t('product.personalisation.add')}
          {hasErrors && !open && <span className="ml-2 text-xs font-medium text-red-700">!</span>}
        </span>
        <ChevronDown className={cn('h-5 w-5 shrink-0 text-ink-muted transition-transform', open && 'rotate-180')} aria-hidden />
      </button>
      {open && (
        <div id={panelId} className="space-y-4 border-t border-sand-200 px-4 py-4">
          <p className="text-xs text-ink-muted">{t('product.personalisation.intro')}</p>
          {fields.map((f) => {
            const id = `${idPrefix}-${f.id}`;
            const value = values[f.id] ?? '';
            const code = errors[f.id];
            const errorId = `${id}-error`;
            const message = code ? t(`product.personalisation.errors.${code}`, { title: f.title, max: f.maxLength }) : undefined;
            return (
              <div key={f.id}>
                <label htmlFor={id} className="mb-1 block text-sm font-medium text-ink">
                  {f.title}{' '}
                  <span className="font-normal text-ink-muted">({f.required ? t('product.personalisation.required') : t('product.personalisation.optional')})</span>
                </label>
                {f.instructions && <p className="mb-1.5 text-xs text-ink-muted">{f.instructions}</p>}
                {f.type === 'list' ? (
                  <div className="relative">
                    <select
                      id={id}
                      value={value}
                      onChange={(e) => onChange(f.id, e.target.value)}
                      aria-invalid={code ? true : undefined}
                      aria-describedby={code ? errorId : undefined}
                      className={cn(
                        'h-12 w-full cursor-pointer appearance-none rounded-lg border bg-white pl-4 pr-10 text-[14px] text-ink focus:outline-none focus:ring-2 focus:ring-brand-600/25',
                        code ? 'border-red-500' : 'border-sand-300 hover:border-ink focus:border-ink',
                      )}
                    >
                      <option value="">{t('product.personalisation.chooseOption')}</option>
                      {f.options.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
                    </select>
                    <ChevronDown className="pointer-events-none absolute right-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-ink-muted" aria-hidden />
                  </div>
                ) : (
                  <>
                    <textarea
                      id={id}
                      value={value}
                      rows={3}
                      onChange={(e) => onChange(f.id, e.target.value)}
                      aria-invalid={code ? true : undefined}
                      aria-describedby={code ? errorId : undefined}
                      className={cn(
                        'w-full resize-y rounded-lg border bg-white px-4 py-3 text-[14px] text-ink focus:outline-none focus:ring-2 focus:ring-brand-600/25',
                        code ? 'border-red-500' : 'border-sand-300 hover:border-ink focus:border-ink',
                      )}
                    />
                    <p className={cn('mt-0.5 text-right text-xs tabular-nums', value.length > f.maxLength ? 'text-red-700' : 'text-ink-muted')}>
                      {value.length}/{f.maxLength}
                    </p>
                  </>
                )}
                {message && (
                  // Already-translated text, so it is rendered directly (the shared FieldError expects an i18n key).
                  <p id={errorId} className="mt-1.5 flex items-start gap-1.5 text-sm text-red-700">
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
                    <span>{message}</span>
                  </p>
                )}
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}

/** Controls state for the section: values, errors and open/closed — used by the product page. */
export function usePersonalisationState(fields: ProductPersonalisation[] | undefined) {
  const [values, setValues] = useState<Record<string, string>>({});
  const [errors, setErrors] = useState<Record<string, PersonalisationErrorCode>>({});
  const [open, setOpen] = useState(() => (fields ?? []).some((f) => f.required));
  const change = (fieldId: string, value: string) => {
    setValues((v) => ({ ...v, [fieldId]: value }));
    setErrors((e) => {
      if (!e[fieldId]) return e;
      const { [fieldId]: _removed, ...rest } = e;
      return rest;
    });
  };
  return { values, errors, setErrors, open, setOpen, change };
}
