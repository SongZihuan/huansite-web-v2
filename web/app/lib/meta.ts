/**
 * 依赖输入：#config、site-meta.ts（静态页元信息、canonical 与 OG 图片路径）、structured-data.ts（JSON-LD）。
 * 目标输出：React Router route `meta()` 使用的完整标签数组：title、长描述 description、author、
 *   唯一的 robots、canonical、Open Graph（短描述）、文章发布与修改时间、Twitter Card（短描述）、JSON-LD。
 * 任务边界：纯函数，不访问 DOM 或运行时路由状态。
 */
import config from '#config' with { type: 'json' };
import { type PostSummary, postModifiedAt } from './post-model.ts';
import {
  absoluteUrl,
  canonical,
  DEFAULT_OG_IMAGE,
  requireStaticPage,
} from './site-meta.ts';
import { type JsonLdDocument, siteStructuredData } from './structured-data.ts';

export const OG_IMAGE_WIDTH = '1200';
export const OG_IMAGE_HEIGHT = '630';

/** 可收录页面的 robots 值。 */
export const INDEX_ROBOTS =
  'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1';
/** 404 与 index=false 页面的 robots 值。 */
export const NOINDEX_ROBOTS = 'noindex';

export type MetaDescriptor =
  | { title: string }
  | { name: string; content: string }
  | { property: string; content: string }
  | { tagName: 'link'; rel: 'canonical'; href: string }
  | { 'script:ld+json': JsonLdDocument };

export type ArticleTimes = {
  /** 发布日期（YYYY-MM-DD）。 */
  readonly publishedTime: string;
  /** 修改日期（YYYY-MM-DD），没有真实修改时间时等于发布日期。 */
  readonly modifiedTime: string;
};

/** 文章的发布与修改时间；没有发布日期时不输出 article:* 标签。 */
export function articleTimes(
  post: Pick<PostSummary, 'publishedAt' | 'updatedAt'>,
): ArticleTimes | undefined {
  if (!post.publishedAt) return undefined;
  return {
    publishedTime: post.publishedAt,
    modifiedTime: postModifiedAt(post) ?? post.publishedAt,
  };
}

export type PageMetaInput = {
  readonly title: string;
  /** 长描述，用于 meta description。 */
  readonly description: string;
  /** 短描述，用于 og:description 与 twitter:description，缺省用长描述。 */
  readonly shortDescription?: string;
  readonly path: string;
  readonly canonicalPath?: string;
  readonly type?: 'website' | 'article';
  readonly image?: string;
  /** 缺省与 title 相同。 */
  readonly imageAlt?: string;
  readonly index?: boolean;
  readonly article?: ArticleTimes;
  readonly structuredData?: JsonLdDocument | readonly JsonLdDocument[];
};

function structuredDataList(input: PageMetaInput): readonly JsonLdDocument[] {
  if (input.structuredData) {
    return Array.isArray(input.structuredData)
      ? input.structuredData
      : [input.structuredData as JsonLdDocument];
  }
  if (input.path === '/') return [siteStructuredData()];
  return [];
}

export function pageMeta(input: PageMetaInput): MetaDescriptor[] {
  const canonicalUrl = canonical(input.canonicalPath ?? input.path);
  const imageUrl = absoluteUrl(input.image ?? DEFAULT_OG_IMAGE);
  const imageAlt = input.imageAlt ?? input.title;
  const ogType = input.type ?? 'website';
  const shortDescription = input.shortDescription ?? input.description;
  const robots = input.index === false ? NOINDEX_ROBOTS : INDEX_ROBOTS;

  const tags: MetaDescriptor[] = [
    { title: input.title },
    { name: 'description', content: input.description },
    { name: 'author', content: config.site.person },
    { name: 'robots', content: robots },
    { tagName: 'link', rel: 'canonical', href: canonicalUrl },
    { property: 'og:title', content: input.title },
    { property: 'og:description', content: shortDescription },
    { property: 'og:url', content: canonicalUrl },
    { property: 'og:type', content: ogType },
    { property: 'og:image', content: imageUrl },
    { property: 'og:image:width', content: OG_IMAGE_WIDTH },
    { property: 'og:image:height', content: OG_IMAGE_HEIGHT },
    { property: 'og:image:alt', content: imageAlt },
    { property: 'og:site_name', content: config.site.name },
    { property: 'og:locale', content: 'zh_CN' },
  ];

  if (input.article) {
    tags.push(
      {
        property: 'article:published_time',
        content: input.article.publishedTime,
      },
      {
        property: 'article:modified_time',
        content: input.article.modifiedTime,
      },
    );
  }

  tags.push(
    { name: 'twitter:card', content: 'summary_large_image' },
    { name: 'twitter:title', content: input.title },
    { name: 'twitter:description', content: shortDescription },
    { name: 'twitter:image', content: imageUrl },
    { name: 'twitter:image:alt', content: imageAlt },
  );

  for (const doc of structuredDataList(input)) {
    tags.push({ 'script:ld+json': doc });
  }

  return tags;
}

/** 静态页（site-meta.ts 的 staticPages）的完整 meta：标题、长短描述、canonical 与 OG 图都取自清单。 */
export function staticPageMeta(
  path: string,
  extra: Pick<PageMetaInput, 'structuredData'> = {},
): MetaDescriptor[] {
  const page = requireStaticPage(path);
  return pageMeta({
    title: page.title,
    description: page.description,
    shortDescription: page.shortDescription,
    path: page.path,
    canonicalPath: page.canonicalPath,
    type: page.ogType,
    image: page.ogImage,
    structuredData: extra.structuredData,
  });
}
