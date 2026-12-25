/**
 * 依赖输入：site-identity.ts、文章与项目摘要、site-meta 的静态页元信息与规范地址、调用方传入的面包屑。
 * 目标输出：首页（WebSite + Organization + Person）、关于页（ProfilePage，
 *   mainEntity 复用首页 Person）、文章列表（ItemList，指向各文章规范地址）、
 *   文章页（Article，author 与首页 Person 一致）、项目页与业务页（ItemList）、
 *   普通页面（WebPage，用 @id 引用首页的 WebSite 与 Organization）与面包屑（BreadcrumbList）
 *   的 schema.org JSON-LD。
 * 任务边界：只描述站点、作者、文章、项目列表与面包屑语义，不渲染。
 *   Person 的法定名、称呼、角色、所在地与站名取自 site-identity。
 *   Organization 的 logo 与 Person 的 image 都指向 /icon-512.png，
 *   Article 的 image 在英文文章页指向英文书桌图，其余情况指向中文书桌图。
 */
import type { Business } from './businesses.ts';
import type { CatalogItem } from './catalog-utils.ts';
import { BUILD_DATE } from './date.ts';
import { type Locale, localizePathname } from './locale.ts';
import { identityFor } from './locale-data.ts';
import {
  type Post,
  type PostSummary,
  postModifiedAt,
  postPath,
  postSeoTitle,
} from './post-model.ts';
import {
  absoluteUrl,
  canonical,
  DEFAULT_OG_IMAGE,
  requireStaticPage,
} from './site-meta.ts';
import { ENGLISH_OG_IMAGE, requireEnglishStaticPage } from './site-meta-en.ts';

export type JsonLdDocument = Readonly<Record<string, unknown>>;

const SCHEMA_CONTEXT = 'https://schema.org';

function homePath(locale: Locale): string {
  return locale === 'en' ? '/en' : '/';
}

function pageUrl(path: string, locale: Locale): string {
  return canonical(localizePathname(path, locale));
}

function homeId(
  fragment: 'website' | 'organization' | 'person',
  locale: Locale = 'zh',
): string {
  return `${canonical(homePath(locale))}#${fragment}`;
}

function schemaLanguage(locale: Locale): 'en' | 'zh-CN' {
  return locale === 'en' ? 'en' : 'zh-CN';
}

function pageMetaFor(path: string, locale: Locale) {
  return locale === 'en'
    ? requireEnglishStaticPage(localizePathname(path, 'en'))
    : requireStaticPage(path);
}

/** Article 的作者：与首页 Person 同一个 @id、名字、别名与外链。 */
function personReference(locale: Locale = 'zh') {
  const identity = identityFor(locale);
  return {
    '@type': 'Person' as const,
    '@id': homeId('person', locale),
    name: identity.legalName,
    alternateName: [identity.person, identity.name],
    url: canonical(homePath(locale)),
    sameAs: [identity.x, identity.github],
  };
}

function personStructuredData(locale: Locale = 'zh') {
  const identity = identityFor(locale);
  const url = canonical(homePath(locale));
  const logo = absoluteUrl('/icon-512.png');
  const description =
    locale === 'en'
      ? `${identity.legalName} (${identity.person}), lead of ${identity.name}, ${identity.role}, independent developer in ${identity.location}, mainly using Go, TypeScript, Python and C.`
      : `${identity.legalName}（${identity.person}），「${identity.name}」的负责人，${identity.role}，在${identity.location}做独立开发与开源项目，主要使用 Go、TypeScript、Python 与 C。`;
  return {
    '@type': 'Person' as const,
    '@id': `${url}#person`,
    name: identity.legalName,
    alternateName: [identity.person, identity.name],
    jobTitle: identity.role,
    description,
    homeLocation: {
      '@type': 'Place' as const,
      name: identity.location,
    },
    url,
    image: logo,
    sameAs: [identity.x, identity.github],
  };
}

export function siteStructuredData(locale: Locale = 'zh') {
  const identity = identityFor(locale);
  const url = canonical(homePath(locale));
  const logo = absoluteUrl('/icon-512.png');
  const websiteId = `${url}#website`;
  const organizationId = `${url}#organization`;
  const person = personStructuredData(locale);
  return {
    '@context': 'https://schema.org' as const,
    '@graph': [
      {
        '@type': 'WebSite' as const,
        '@id': websiteId,
        name: identity.name,
        url,
        inLanguage: schemaLanguage(locale),
        description: pageMetaFor('/', locale).description,
        publisher: { '@id': organizationId },
      },
      {
        '@type': 'Organization' as const,
        '@id': organizationId,
        name: identity.name,
        url,
        logo,
        founder: { '@id': person['@id'] },
      },
      person,
    ],
  } as const;
}

export function aboutStructuredData(locale: Locale = 'zh'): JsonLdDocument {
  const identity = identityFor(locale);
  return {
    '@context': 'https://schema.org',
    '@type': 'ProfilePage',
    name:
      locale === 'en' ? `About - ${identity.name}` : `关于 - ${identity.name}`,
    url: pageUrl('/about', locale),
    inLanguage: schemaLanguage(locale),
    mainEntity: personStructuredData(locale),
  };
}

export function writingStructuredData(
  posts: readonly Pick<PostSummary, 'slug' | 'title'>[],
  locale: Locale = 'zh',
): JsonLdDocument {
  const identity = identityFor(locale);
  const url = pageUrl('/writing', locale);
  return {
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    name:
      locale === 'en'
        ? `Writing - ${identity.name}`
        : `文章 - ${identity.name}`,
    url,
    inLanguage: schemaLanguage(locale),
    numberOfItems: posts.length,
    itemListElement: posts.map((post, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: post.title,
      url: canonical(localizePathname(postPath(post), locale)),
    })),
  };
}

export function articleStructuredData(
  post: Pick<
    Post,
    | 'slug'
    | 'title'
    | 'seoTitle'
    | 'metaDescription'
    | 'publishedAt'
    | 'updatedAt'
    | 'enAvailable'
  >,
  locale: Locale = 'zh',
): JsonLdDocument {
  const untranslated = locale === 'en' && post.enAvailable === false;
  const graphLocale = untranslated ? 'zh' : locale;
  const identity = identityFor(graphLocale);
  const homeUrl = canonical(homePath(graphLocale));
  const articleUrl = untranslated
    ? canonical(postPath(post))
    : canonical(localizePathname(postPath(post), locale));
  const imageUrl = absoluteUrl(
    graphLocale === 'en' ? ENGLISH_OG_IMAGE.path : DEFAULT_OG_IMAGE.path,
  );
  const datePublished = post.publishedAt ?? BUILD_DATE;
  const dateModified = postModifiedAt(post) ?? BUILD_DATE;
  return {
    '@context': SCHEMA_CONTEXT,
    '@type': 'Article',
    headline: postSeoTitle(post),
    description: post.metaDescription,
    url: articleUrl,
    mainEntityOfPage: {
      '@type': 'WebPage',
      '@id': articleUrl,
    },
    inLanguage: untranslated ? 'zh-CN' : schemaLanguage(locale),
    datePublished,
    dateModified,
    license: 'https://creativecommons.org/licenses/by/4.0/',
    image: {
      '@type': 'ImageObject',
      url: imageUrl,
      width: 1200,
      height: 630,
    },
    author: personReference(graphLocale),
    publisher: {
      '@type': 'Organization',
      '@id': homeId('organization', graphLocale),
      name: identity.name,
      url: homeUrl,
      logo: {
        '@type': 'ImageObject',
        url: absoluteUrl('/icon-512.png'),
      },
    },
  };
}

export function businessesStructuredData(
  items: readonly Pick<Business, 'name' | 'description' | 'url'>[],
  locale: Locale = 'zh',
): JsonLdDocument {
  const identity = identityFor(locale);
  const url = pageUrl('/businesses', locale);
  return {
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    name:
      locale === 'en'
        ? `Products - ${identity.name}`
        : `业务 - ${identity.name}`,
    url,
    inLanguage: schemaLanguage(locale),
    numberOfItems: items.length,
    itemListElement: items.map((item, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: item.name,
      description: item.description,
      url: item.url,
    })),
  };
}

export function projectsStructuredData(
  items: readonly CatalogItem[],
  locale: Locale = 'zh',
): JsonLdDocument {
  const identity = identityFor(locale);
  const url = pageUrl('/projects', locale);
  return {
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    name:
      locale === 'en'
        ? `Projects - ${identity.name}`
        : `项目 - ${identity.name}`,
    url,
    inLanguage: schemaLanguage(locale),
    numberOfItems: items.length,
    itemListElement: items.map((item, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: item.name,
      description: item.description,
      url: item.url,
    })),
  };
}

/**
 * 普通页面（隐私政策、办公室、前台对话）的 WebPage：名称、地址与描述取自静态页清单，
 * 只用 @id 引用首页的 WebSite 与 Organization，不重复定义实体。
 */
export function webPageStructuredData(
  path: string,
  locale: Locale = 'zh',
): JsonLdDocument {
  const page =
    locale === 'en' ? pageMetaFor(path, locale) : requireStaticPage(path);
  const url = canonical(page.canonicalPath ?? page.path);
  return {
    '@context': SCHEMA_CONTEXT,
    '@type': 'WebPage',
    '@id': `${url}#webpage`,
    name: page.title,
    url,
    description: page.description,
    inLanguage: schemaLanguage(locale),
    isPartOf: { '@id': homeId('website', locale) },
    about: { '@id': homeId('organization', locale) },
    publisher: { '@id': homeId('organization', locale) },
  };
}

/**
 * 面包屑的一级。形状与官网面包屑组件的 CrumbItem 兼容，路由用同一份数组渲染可见面包屑
 * 和生成 BreadcrumbList，保证两者逐级一致。
 */
export type BreadcrumbEntry = {
  /** 页面上看得见的面包屑文字。 */
  readonly label: string;
  /** 站内路径，转换成规范地址；最后一级是当前页自身的路径。 */
  readonly to: string;
};

/** 与页面可见面包屑逐级一致的 BreadcrumbList，最后一级是当前页。 */
export function breadcrumbStructuredData(
  items: readonly BreadcrumbEntry[],
): JsonLdDocument {
  return {
    '@context': SCHEMA_CONTEXT,
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: item.label,
      item: canonical(item.to),
    })),
  };
}
