/**
 * 依赖输入：web/config.json、文章与项目摘要、site-meta 的规范地址。
 * 目标输出：首页（WebSite + Organization + Person）、关于页（ProfilePage，
 *   mainEntity 复用首页 Person）、文章列表（ItemList，指向各文章规范地址）、
 *   文章页（Article）与项目页（ItemList）的 schema.org JSON-LD。
 * 任务边界：只描述站点、作者、文章与项目列表语义，不渲染。
 *   Organization 的 logo 与 Person 的 image 都指向 /icon-512.png。
 */
import config from '#config' with { type: 'json' };
import type { CatalogItem } from './catalog-utils.ts';
import { BUILD_DATE } from './date.ts';
import { type PostSummary, postPath } from './post-model.ts';
import { absoluteUrl, canonical, postOgImagePath } from './site-meta.ts';

export type JsonLdDocument = Readonly<Record<string, unknown>>;

function personStructuredData() {
  const url = canonical('/');
  const logo = `${config.site.url}/icon-512.png`;
  return {
    '@type': 'Person' as const,
    '@id': `${url}#person`,
    name: config.site.person,
    alternateName: config.site.legalName,
    jobTitle: '独立开源开发者',
    description: `${config.site.name}负责人，在广州做独立开发与开源项目，主要使用 Go、TypeScript、Python 与 C。`,
    homeLocation: {
      '@type': 'Place' as const,
      name: '广州',
    },
    url,
    image: logo,
    sameAs: [config.site.x, config.site.github],
  };
}

export function siteStructuredData() {
  const url = canonical('/');
  const logo = `${config.site.url}/icon-512.png`;
  const websiteId = `${url}#website`;
  const organizationId = `${url}#organization`;
  const person = personStructuredData();
  return {
    '@context': 'https://schema.org' as const,
    '@graph': [
      {
        '@type': 'WebSite' as const,
        '@id': websiteId,
        name: config.site.name,
        url,
        inLanguage: 'zh-CN' as const,
        description: `${config.site.name}：负责人${config.site.person}在广州做独立开发，公开开源项目、技术文章与线上办公室。`,
        publisher: { '@id': organizationId },
      },
      {
        '@type': 'Organization' as const,
        '@id': organizationId,
        name: config.site.name,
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
    name: `关于 - ${config.site.name}`,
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
    name: `文章 - ${config.site.name}`,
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
    PostSummary,
    'slug' | 'title' | 'description' | 'publishedAt' | 'updatedAt'
  >,
): JsonLdDocument {
  const homeUrl = canonical('/');
  const articleUrl = canonical(postPath(post));
  const imageUrl = absoluteUrl(postOgImagePath(post));
  const datePublished = post.publishedAt ?? BUILD_DATE;
  const dateModified = post.updatedAt ?? post.publishedAt ?? BUILD_DATE;
  return {
    '@context': 'https://schema.org',
    '@type': 'Article',
    headline: post.title,
    description: post.description,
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
    author: {
      '@type': 'Person',
      '@id': `${homeUrl}#person`,
      name: config.site.person,
      url: homeUrl,
    },
    publisher: {
      '@type': 'Organization',
      '@id': `${homeUrl}#organization`,
      name: config.site.name,
      url: homeUrl,
      logo: {
        '@type': 'ImageObject',
        url: `${config.site.url}/icon-512.png`,
      },
    },
  };
}

export function projectsStructuredData(
  items: readonly CatalogItem[],
): JsonLdDocument {
  const url = canonical('/projects');
  return {
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    name: `项目 - ${config.site.name}`,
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
