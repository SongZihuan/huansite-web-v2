/**
 * 依赖输入：locale 与站点身份、site-meta.ts / site-meta-en.ts、hreflang.ts、structured-data.ts、
 *   site-url.ts（构建期 SITE_NOINDEX：开启时全部页面的 robots 都是 noindex）。
 * 目标输出：React Router route `meta()` 使用的完整标签数组：title、长描述 description、author、
 *   唯一的 robots、canonical、hreflang、Open Graph（短描述与 locale）、文章发布与修改时间、Twitter Card、JSON-LD。
 * 任务边界：纯函数，不访问 DOM 或运行时路由状态。
 */
import { hreflangLinks, isUntranslatedEnglishArticle } from './hreflang.ts';
import {
  type Locale,
  localeFromPathname,
  pagePathname,
  zhPathFromPathname,
} from './locale.ts';
import { identityFor } from './locale-data.ts';
import { type PostSummary, postModifiedAt } from './post-model.ts';
import {
  absoluteUrl,
  canonical,
  DEFAULT_OG_IMAGE,
  type OgImage,
  requireStaticPage,
} from './site-meta.ts';
import { ENGLISH_OG_IMAGE, requireEnglishStaticPage } from './site-meta-en.ts';
import { siteNoindex } from './site-url.ts';
import { type JsonLdDocument, siteStructuredData } from './structured-data.ts';

export const OG_IMAGE_WIDTH = '1200';
export const OG_IMAGE_HEIGHT = '630';

/** 可收录页面的 robots 值。 */
export const INDEX_ROBOTS =
  'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1';
/** 404、index=false 页面与 SITE_NOINDEX 构建下全部页面的 robots 值。 */
export const NOINDEX_ROBOTS = 'noindex';
/** 缺英文稿的英文文章页：不收录，但允许顺着链接发现中文原文。 */
export const NOINDEX_FOLLOW_ROBOTS = 'noindex, follow';

/** 页面的 robots 值：全站禁止收录或本页 index=false 时是 noindex，否则是完整的 index 指令。 */
export function robotsContent(
  index: boolean | undefined,
  noindexSite: boolean = siteNoindex,
  follow = false,
): string {
  if (noindexSite) return NOINDEX_ROBOTS;
  if (index === false) return follow ? NOINDEX_FOLLOW_ROBOTS : NOINDEX_ROBOTS;
  return INDEX_ROBOTS;
}

export type MetaDescriptor =
  | { title: string }
  | { name: string; content: string }
  | { property: string; content: string }
  | { tagName: 'link'; rel: 'canonical'; href: string }
  | {
      tagName: 'link';
      rel: 'alternate';
      hrefLang: string;
      href: string;
    }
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
  /** 分享图，缺省为书桌图。 */
  readonly image?: OgImage;
  readonly index?: boolean;
  readonly article?: ArticleTimes;
  readonly structuredData?: JsonLdDocument | readonly JsonLdDocument[];
  /** 文章是否有英文稿。静态双语页可省略。 */
  readonly englishAvailable?: boolean;
  /** 显式语言。404 等路径本身不含 /en 时用来保持英文 meta。 */
  readonly locale?: Locale;
};

function structuredDataList(input: PageMetaInput): readonly JsonLdDocument[] {
  if (input.structuredData) {
    return Array.isArray(input.structuredData)
      ? input.structuredData
      : [input.structuredData as JsonLdDocument];
  }
  const path = pagePathname(input.path);
  if (path === '/' || path === '/en') {
    return [siteStructuredData(localeFromPathname(path))];
  }
  return [];
}

function canonicalPathFor(
  input: PageMetaInput,
  path: string,
  untranslated: boolean,
): string {
  if (untranslated) return zhPathFromPathname(path);
  return input.canonicalPath ?? path;
}

function defaultOgImage(locale: 'zh' | 'en', image: OgImage | undefined) {
  if (image) return image;
  return locale === 'en' ? ENGLISH_OG_IMAGE : DEFAULT_OG_IMAGE;
}

export function pageMeta(input: PageMetaInput): MetaDescriptor[] {
  const path = pagePathname(input.path);
  const locale = input.locale ?? localeFromPathname(path);
  const untranslated = isUntranslatedEnglishArticle(
    path,
    input.englishAvailable,
  );
  const canonicalUrl = canonical(canonicalPathFor(input, path, untranslated));
  const image = defaultOgImage(locale, input.image);
  const imageUrl = absoluteUrl(image.path);
  const imageAlt = image.alt;
  const ogType = input.type ?? 'website';
  const shortDescription = input.shortDescription ?? input.description;
  const robots = robotsContent(
    untranslated ? false : input.index,
    siteNoindex,
    untranslated,
  );
  const identity = identityFor(locale);
  const ogLocale = locale === 'en' ? 'en_US' : 'zh_CN';
  const alternateLocale = locale === 'en' ? 'zh_CN' : 'en_US';

  const tags: MetaDescriptor[] = [
    { title: input.title },
    { name: 'description', content: input.description },
    { name: 'author', content: identity.legalName },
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
    { property: 'og:site_name', content: identity.name },
    { property: 'og:locale', content: ogLocale },
  ];

  const alternates = hreflangLinks(path, input.englishAvailable);
  for (const link of alternates) {
    tags.push({
      tagName: 'link',
      rel: 'alternate',
      hrefLang: link.hrefLang,
      href: link.href,
    });
  }
  if (alternates.some((link) => link.hrefLang === 'en')) {
    tags.push({ property: 'og:locale:alternate', content: alternateLocale });
  }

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

/** 静态页完整 meta：中文取 site-meta.ts，英文取 site-meta-en.ts；path 可以是 /en 路径。 */
export function staticPageMeta(
  path: string,
  extra: Pick<PageMetaInput, 'structuredData'> = {},
): MetaDescriptor[] {
  const pagePath = pagePathname(path);
  const locale = localeFromPathname(pagePath);
  const zhPath = zhPathFromPathname(pagePath);
  const page =
    locale === 'en'
      ? requireEnglishStaticPage(pagePath === '/en' ? '/en' : `/en${zhPath}`)
      : requireStaticPage(zhPath);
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
