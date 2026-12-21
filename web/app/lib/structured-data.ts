/**
 * 依赖输入：site-identity.ts、文章与项目摘要、site-meta 的静态页元信息与规范地址、调用方传入的面包屑。
 * 目标输出：首页（WebSite + Organization + Person）、关于页（ProfilePage，
 *   mainEntity 复用首页 Person）、文章列表（ItemList，指向各文章规范地址）、
 *   文章页（Article，author 与首页 Person 一致）、项目页与业务页（ItemList）、
 *   普通页面（WebPage，用 @id 引用首页的 WebSite 与 Organization）与面包屑（BreadcrumbList）
 *   的 schema.org JSON-LD。
 * 任务边界：只描述站点、作者、文章、项目列表与面包屑语义，不渲染。
 *   Person 的法定名、称呼、角色、所在地与站名取自 site-identity。
 *   Organization 的 logo 与 Person 的 image 都指向 /icon-512.png，Article 的 image 是书桌图。
 */
import type { Business } from './businesses.ts';
import type { CatalogItem } from './catalog-utils.ts';
import { BUILD_DATE } from './date.ts';
import {
  type Post,
  type PostSummary,
  postModifiedAt,
  postPath,
  postSeoTitle,
} from './post-model.ts';
import { siteIdentity } from './site-identity.ts';
import {
  absoluteUrl,
  canonical,
  DEFAULT_OG_IMAGE,
  requireStaticPage,
} from './site-meta.ts';

export type JsonLdDocument = Readonly<Record<string, unknown>>;

const SCHEMA_CONTEXT = 'https://schema.org';

function homeId(fragment: 'website' | 'organization' | 'person'): string {
  return `${canonical('/')}#${fragment}`;
}

/** Person 的名字是法定名，别名依次是对外称呼与站名。 */
const PERSON_NAME = siteIdentity.legalName;
const PERSON_ALTERNATE_NAMES = [siteIdentity.person, siteIdentity.name];
const PERSON_SAME_AS = [siteIdentity.x, siteIdentity.github];

/** Article 的作者：与首页 Person 同一个 @id、名字、别名与外链。 */
function personReference() {
  return {
    '@type': 'Person' as const,
    '@id': homeId('person'),
    name: PERSON_NAME,
    alternateName: PERSON_ALTERNATE_NAMES,
    url: canonical('/'),
    sameAs: PERSON_SAME_AS,
  };
}

function personStructuredData() {
  const url = canonical('/');
  const logo = absoluteUrl('/icon-512.png');
  return {
    '@type': 'Person' as const,
    '@id': `${url}#person`,
    name: PERSON_NAME,
    alternateName: PERSON_ALTERNATE_NAMES,
    jobTitle: siteIdentity.role,
    description: `${siteIdentity.legalName}（${siteIdentity.person}），「${siteIdentity.name}」的负责人，${siteIdentity.role}，在${siteIdentity.location}做独立开发与开源项目，主要使用 Go、TypeScript、Python 与 C。`,
    homeLocation: {
      '@type': 'Place' as const,
      name: siteIdentity.location,
    },
    url,
    image: logo,
    sameAs: PERSON_SAME_AS,
  };
}

export function siteStructuredData() {
  const url = canonical('/');
  const logo = absoluteUrl('/icon-512.png');
  const websiteId = `${url}#website`;
  const organizationId = `${url}#organization`;
  const person = personStructuredData();
  return {
    '@context': 'https://schema.org' as const,
    '@graph': [
      {
        '@type': 'WebSite' as const,
        '@id': websiteId,
        name: siteIdentity.name,
        url,
        inLanguage: 'zh-CN' as const,
        description: requireStaticPage('/').description,
        publisher: { '@id': organizationId },
      },
      {
        '@type': 'Organization' as const,
        '@id': organizationId,
        name: siteIdentity.name,
        url,
        logo,
        founder: { '@id': person['@id'] },
      },
      person,
    ],
  } as const;
}

export function aboutStructuredData(): JsonLdDocument {
  return {
    '@context': 'https://schema.org',
    '@type': 'ProfilePage',
    name: `关于 - ${siteIdentity.name}`,
    url: canonical('/about'),
    mainEntity: personStructuredData(),
  };
}

export function writingStructuredData(
  posts: readonly Pick<PostSummary, 'slug' | 'title'>[],
): JsonLdDocument {
  const url = canonical('/writing');
  return {
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    name: `文章 - ${siteIdentity.name}`,
    url,
    numberOfItems: posts.length,
    itemListElement: posts.map((post, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: post.title,
      url: canonical(postPath(post)),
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
  >,
): JsonLdDocument {
  const homeUrl = canonical('/');
  const articleUrl = canonical(postPath(post));
  const imageUrl = absoluteUrl(DEFAULT_OG_IMAGE.path);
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
    inLanguage: 'zh-CN',
    datePublished,
    dateModified,
    license: 'https://creativecommons.org/licenses/by/4.0/',
    image: {
      '@type': 'ImageObject',
      url: imageUrl,
      width: 1200,
      height: 630,
    },
    author: personReference(),
    publisher: {
      '@type': 'Organization',
      '@id': homeId('organization'),
      name: siteIdentity.name,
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
): JsonLdDocument {
  const url = canonical('/businesses');
  return {
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    name: `业务 - ${siteIdentity.name}`,
    url,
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
): JsonLdDocument {
  const url = canonical('/projects');
  return {
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    name: `项目 - ${siteIdentity.name}`,
    url,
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
export function webPageStructuredData(path: string): JsonLdDocument {
  const page = requireStaticPage(path);
  const url = canonical(page.canonicalPath ?? page.path);
  return {
    '@context': SCHEMA_CONTEXT,
    '@type': 'WebPage',
    '@id': `${url}#webpage`,
    name: page.title,
    url,
    description: page.description,
    inLanguage: 'zh-CN',
    isPartOf: { '@id': homeId('website') },
    about: { '@id': homeId('organization') },
    publisher: { '@id': homeId('organization') },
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
