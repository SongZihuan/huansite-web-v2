/**
 * 依赖输入：#config、pages.ts（canonical 与 OG 图片路径）、structured-data.ts（JSON-LD）。
 * 目标输出：React Router route `meta()` 使用的完整标签数组（title、description、canonical、
 *   Open Graph、Twitter Card、JSON-LD、robots）。
 * 任务边界：纯函数，不访问 DOM 或运行时路由状态。
 */
import config from '#config' with { type: 'json' };
import { absoluteUrl, canonical, DEFAULT_OG_IMAGE } from './site-meta.ts';
import { type JsonLdDocument, siteStructuredData } from './structured-data.ts';

export const OG_IMAGE_WIDTH = '1200';
export const OG_IMAGE_HEIGHT = '630';

export type MetaDescriptor =
  | { title: string }
  | { name: string; content: string }
  | { property: string; content: string }
  | { tagName: 'link'; rel: 'canonical'; href: string }
  | { 'script:ld+json': JsonLdDocument };

export function pageMeta(input: {
  title: string;
  description: string;
  path: string;
  canonicalPath?: string;
  type?: 'website' | 'article';
  image?: string;
  imageAlt?: string;
  index?: boolean;
  structuredData?: JsonLdDocument;
}): MetaDescriptor[] {
  const canonicalUrl = canonical(input.canonicalPath ?? input.path);
  const imageUrl = absoluteUrl(input.image ?? DEFAULT_OG_IMAGE);
  const imageAlt = input.imageAlt ?? input.title;
  const ogType = input.type ?? 'website';

  const tags: MetaDescriptor[] = [
    { title: input.title },
    { name: 'description', content: input.description },
    { tagName: 'link', rel: 'canonical', href: canonicalUrl },
    { property: 'og:title', content: input.title },
    { property: 'og:description', content: input.description },
    { property: 'og:url', content: canonicalUrl },
    { property: 'og:type', content: ogType },
    { property: 'og:image', content: imageUrl },
    { property: 'og:image:width', content: OG_IMAGE_WIDTH },
    { property: 'og:image:height', content: OG_IMAGE_HEIGHT },
    { property: 'og:image:alt', content: imageAlt },
    { property: 'og:site_name', content: config.site.name },
    { property: 'og:locale', content: 'zh_CN' },
    { name: 'twitter:card', content: 'summary_large_image' },
    { name: 'twitter:title', content: input.title },
    { name: 'twitter:description', content: input.description },
    { name: 'twitter:image', content: imageUrl },
    { name: 'twitter:image:alt', content: imageAlt },
  ];

  if (input.structuredData) {
    tags.push({ 'script:ld+json': input.structuredData });
  } else if (input.path === '/') {
    tags.push({ 'script:ld+json': siteStructuredData() });
  }

  if (input.index === false) {
    tags.push({ name: 'robots', content: 'noindex' });
  }

  return tags;
}
