import { canonical } from './pages.ts';

type MetaDescriptor =
  | { title: string }
  | { name: string; content: string }
  | { tagName: 'link'; rel: 'canonical'; href: string };

export function pageMeta(input: {
  title: string;
  description: string;
  path: string;
  index?: boolean;
}): MetaDescriptor[] {
  const tags: MetaDescriptor[] = [
    { title: input.title },
    { name: 'description', content: input.description },
    { tagName: 'link', rel: 'canonical', href: canonical(input.path) },
  ];
  if (input.index === false) {
    tags.push({ name: 'robots', content: 'noindex' });
  }
  return tags;
}
