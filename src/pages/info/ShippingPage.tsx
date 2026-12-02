import { contentLanguage } from '@/utils/money';
import { useTranslation } from 'react-i18next';
import { useAsync } from '@/hooks/useAsync';
import { useLanguage, useLocalized, useMoney } from '@/hooks/useLocale';
import { contentService } from '@/services/contentService';
import { useSiteSettings } from '@/store/siteSettings';
import { CustomerCareShell } from '@/components/layout/CustomerCareShell';
import { Sections, type InfoSection } from '@/components/info/InfoShell';

export default function ShippingPage() {
  const { t } = useTranslation();
  const loc = useLocalized();
  const lang = useLanguage();
  const money = useMoney();
  const liveZones = useSiteSettings((s) => s.shipping.zones);
  const { data: live } = useAsync('content:page:shipping', () => contentService.getPage('shipping'));
  const content = live?.content;

  const title = content ? loc(content.title) : '';
  const intro = content ? loc(content.intro) : '';
  const sections: InfoSection[] = content
    ? content.sections.map((s) => ({ heading: loc(s.heading), body: loc(s.body) }))
    : [];
  // Flag admin-written page content that has no translation yet for the shopper's language.
  const contentLang = contentLanguage(lang);
  const showUntranslated = !!contentLang && !!content && !content.intro[contentLang];

  const rows = liveZones.map((z) => ({
    key: z.id,
    name: z.name,
    standard: z.standard.enabled ? { price: z.standard.rate, minDays: z.standard.minDays, maxDays: z.standard.maxDays } : null,
    express: z.express.enabled ? { price: z.express.rate, minDays: z.express.minDays, maxDays: z.express.maxDays } : null,
  }));

  return (
    <CustomerCareShell title={title} intro={showUntranslated ? undefined : intro}>
      <Sections sections={sections} />
    </CustomerCareShell>
  );
}
