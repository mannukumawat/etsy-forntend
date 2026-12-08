import { useState, type FormEvent } from 'react';
import { BellRing, CheckCircle2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { offersApi } from '@/api';
import { Button } from '@/components/ui/Button';
import { TextField } from '@/components/ui/Form';
import { useAuth } from '@/store/session';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/** "Notify me when it's back" for a sold-out product that has restock requests turned on. */
export function RestockRequestForm({ slug }: { slug: string }) {
  const { t } = useTranslation();
  const user = useAuth((s) => s.user);
  const [email, setEmail] = useState(user?.email ?? '');
  const [state, setState] = useState<'idle' | 'sending' | 'done'>('idle');
  const [error, setError] = useState<string | undefined>();

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const value = email.trim();
    if (!EMAIL_RE.test(value)) {
      setError(t('offers.restockInvalidEmail', { defaultValue: 'Enter a valid email address.' }));
      return;
    }
    setError(undefined);
    setState('sending');
    try {
      await offersApi.requestRestockAlert(slug, value);
      setState('done');
    } catch {
      setState('idle');
      setError(t('offers.restockFailed', { defaultValue: 'We could not save your request. Please try again.' }));
    }
  };

  if (state === 'done') {
    return (
      <p role="status" className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800">
        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
        {t('offers.restockDone', { defaultValue: 'Thanks! We will email you once it is back in stock.' })}
      </p>
    );
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-3 rounded-xl border border-sand-200 bg-white p-4">
      <p className="flex items-center gap-2 text-sm font-semibold text-ink">
        <BellRing className="h-4 w-4 text-brand-700" aria-hidden />
        {t('offers.restockTitle', { defaultValue: 'Notify me when it’s back' })}
      </p>
      <TextField
        label={t('offers.restockEmail', { defaultValue: 'Email' })}
        hideLabel
        type="email"
        autoComplete="email"
        placeholder={t('offers.restockEmail', { defaultValue: 'Email' })}
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        error={error}
      />
      <Button type="submit" variant="outline" fullWidth loading={state === 'sending'}>
        {t('offers.restockSubmit', { defaultValue: 'Notify me' })}
      </Button>
    </form>
  );
}
