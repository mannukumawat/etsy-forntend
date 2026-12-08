import { contentLanguage } from '@/utils/money';
import { useAsync } from '@/hooks/useAsync';
import { useLanguage, useLocalized } from '@/hooks/useLocale';
import { contentService } from '@/services/contentService';
import { CustomerCareShell } from '@/components/layout/CustomerCareShell';
import { Sections, type InfoSection } from '@/components/info/InfoShell';

// Per-destination rates are shown on the product page delivery estimator and at checkout,
// so this page renders only the admin-written shipping policy content.
export default function ShippingPage() {
  const loc = useLocalized();
  const lang = useLanguage();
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

  return (
    <CustomerCareShell title={title} intro={showUntranslated ? undefined : intro}>
      <Sections sections={sections} />
    </CustomerCareShell>
  );
}
