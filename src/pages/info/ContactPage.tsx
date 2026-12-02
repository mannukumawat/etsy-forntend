import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useTranslation } from 'react-i18next';
import { Clock, Mail, MapPin, MessageSquare, Phone, Send } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Notice } from '@/components/ui/Feedback';
import { SelectField, TextareaField, TextField } from '@/components/ui/Form';
import { useAsync } from '@/hooks/useAsync';
import { useLocalized } from '@/hooks/useLocale';
import { contactService } from '@/services/miscService';
import { contentService } from '@/services/contentService';
import { useSiteSettings } from '@/store/siteSettings';
import { useUi } from '@/store/ui';
import { CONTACT_SUBJECTS, contactSchema, type ContactValues } from '@/utils/validation';
import { CustomerCareShell } from '@/components/layout/CustomerCareShell';

export default function ContactPage() {
  const { t } = useTranslation();
  const loc = useLocalized();
  const toast = useUi((s) => s.toast);
  const storeContact = useSiteSettings((s) => s.store.contact);
  const { data: live } = useAsync('content:page:contact', () => contentService.getPage('contact'));
  const pageTitle = live?.content ? loc(live.content.title) : '';
  const pageIntro = live?.content ? loc(live.content.intro) : '';
  const [sent, setSent] = useState<{ name: string; ref: string } | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<ContactValues>({
    resolver: zodResolver(contactSchema),
    mode: 'onTouched',
    defaultValues: { name: '', email: '', subject: undefined, orderNumber: '', message: '' },
  });
  const subject = watch('subject');

  const onSubmit = async (values: ContactValues) => {
    try {
      const { reference } = await contactService.send(values);
      setSent({ name: values.name, ref: reference });
      reset();
    } catch {
      toast(t('toast.error'), 'error');
    }
  };

  return (
    <CustomerCareShell title={pageTitle} intro={pageIntro}>
      <div className="space-y-8">
        {/* Contact info strip */}
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="flex items-center gap-4 rounded-2xl border border-sand-100 bg-white px-6 py-5 shadow-sm">
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-brand-50">
              <Mail className="h-5 w-5 text-brand-600" aria-hidden />
            </span>
            <div className="min-w-0">
              <p className="text-xs font-semibold uppercase tracking-widest text-ink-muted">Email</p>
              <p className="mt-0.5 break-all text-sm font-medium text-ink">{storeContact.email}</p>
            </div>
          </div>
          <div className="flex items-center gap-4 rounded-2xl border border-sand-100 bg-white px-6 py-5 shadow-sm">
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-brand-50">
              <Phone className="h-5 w-5 text-brand-600" aria-hidden />
            </span>
            <div>
              <p className="text-xs font-semibold uppercase tracking-widest text-ink-muted">Phone</p>
              <p className="mt-0.5 text-sm font-medium text-ink">{storeContact.phone}</p>
            </div>
          </div>
          <div className="flex items-center gap-4 rounded-2xl border border-sand-100 bg-white px-6 py-5 shadow-sm">
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-brand-50">
              <MapPin className="h-5 w-5 text-brand-600" aria-hidden />
            </span>
            <div>
              <p className="text-xs font-semibold uppercase tracking-widest text-ink-muted">Address</p>
              <p className="mt-0.5 text-sm font-medium text-ink">{storeContact.address}</p>
            </div>
          </div>
          <div className="flex items-center gap-4 rounded-2xl border border-sand-100 bg-white px-6 py-5 shadow-sm">
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-brand-50">
              <Clock className="h-5 w-5 text-brand-600" aria-hidden />
            </span>
            <div>
              <p className="text-xs font-semibold uppercase tracking-widest text-ink-muted">{t('pages.contact.hours')}</p>
              <p className="mt-0.5 text-sm font-medium text-ink">{loc(storeContact.hours)}</p>
            </div>
          </div>
        </div>

        {/* Form — full width */}
        {sent ? (
          <Notice tone="success" role="status">
            {t('pages.contact.sent', { name: sent.name, ref: sent.ref })}
          </Notice>
        ) : (
          <form onSubmit={handleSubmit(onSubmit)} noValidate className="card overflow-hidden">
            <div className="border-b border-sand-100 bg-ivory px-6 py-5 sm:px-10">
              <h2 className="flex items-center gap-2 font-sans text-base font-semibold text-ink">
                <MessageSquare className="h-5 w-5 text-brand-600" aria-hidden />
                {t('pages.contact.send')}
              </h2>
            </div>
            <div className="space-y-6 p-6 sm:p-10">
              <div className="grid gap-5 sm:grid-cols-2">
                <TextField id="ct-name" label={t('pages.contact.name')} autoComplete="name" required error={errors.name?.message} {...register('name')} />
                <TextField id="ct-email" type="email" label={t('pages.contact.email')} autoComplete="email" required error={errors.email?.message} {...register('email')} />
              </div>
              <SelectField id="ct-subject" label={t('pages.contact.subject')} required error={errors.subject?.message} defaultValue="" {...register('subject')}>
                <option value="" disabled>
                  {t('address.select')}
                </option>
                {CONTACT_SUBJECTS.map((s) => (
                  <option key={s} value={s}>
                    {t(`pages.contact.subjects.${s}`)}
                  </option>
                ))}
              </SelectField>
              {subject === 'order' && (
                <TextField id="ct-order" label={t('pages.contact.orderNumber')} placeholder={t('track.orderPlaceholder')} error={errors.orderNumber?.message} {...register('orderNumber')} />
              )}
              <TextareaField id="ct-message" label={t('pages.contact.message')} required rows={9} error={errors.message?.message} {...register('message')} />
              <div className="flex items-center justify-end gap-4 border-t border-sand-100 pt-5">
                <Button type="submit" size="lg" loading={isSubmitting} icon={<Send className="h-4 w-4" />}>
                  {isSubmitting ? t('pages.contact.sending') : t('pages.contact.send')}
                </Button>
              </div>
            </div>
          </form>
        )}
      </div>
    </CustomerCareShell>
  );
}
