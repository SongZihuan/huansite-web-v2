import config from '#config' with { type: 'json' };
import { canonical } from './pages.ts';
import { siteStructuredData } from './structured-data.ts';

type MetaDescriptor =
  | { title: string }
  | { name: string; content: string }
  | { property: string; content: string }
  | { tagName: 'link'; rel: 'canonical'; href: string }
  | { 'script:ld+json': ReturnType<typeof siteStructuredData> };

export function pageMeta(input: {
  title: string;
  description: string;
  path: string;
  index?: boolean;
}): MetaDescriptor[] {
  const tags: MetaDescriptor[] = [
    { title: input.title },
    { name: 'description', content: input.description },
    { property: 'og:title', content: input.title },
    { property: 'og:site_name', content: config.site.name },
    { tagName: 'link', rel: 'canonical', href: canonical(input.path) },
  ];
  if (input.path === '/') {
    tags.push({ 'script:ld+json': siteStructuredData() });
  }
  if (input.index === false) {
    tags.push({ name: 'robots', content: 'noindex' });
  }
  return tags;
}
