import config from '#config' with { type: 'json' };
import { posts } from './posts.ts';

export const siteUrl = config.site.url;

export type Page = {
  path: string;
  title: string;
  description: string;
  navLabel?: string;
};

const article = posts[0];

export const pages: readonly Page[] = [
  {
    path: '/',
    title: config.site.name,
    description: '子桓的个人数字锚点。从这里去看办公室、对话和项目。',
    navLabel: '首页',
  },
  {
    path: '/office',
    title: `办公室 - ${config.site.name}`,
    description: '业务所在的办公室页面。',
    navLabel: '办公室',
  },
  {
    path: '/chat',
    title: `对话 - ${config.site.name}`,
    description: '对话页面。没有对话时，从这里进入长文。',
    navLabel: '对话',
  },
  {
    path: '/projects',
    title: `项目 - ${config.site.name}`,
    description: '以访达方式浏览项目的页面。',
    navLabel: '项目',
  },
  {
    path: `/writing/${article.slug}`,
    title: `${article.title} - ${config.site.name}`,
    description: article.description,
  },
];

export function navPages(): Page[] {
  return pages.filter((page) => page.navLabel);
}

export function pageByPath(path: string): Page | undefined {
  return pages.find((page) => page.path === path);
}

export function canonical(path: string): string {
  if (path === '/') return `${siteUrl}/`;
  return `${siteUrl}${path}`;
}

export function prerenderPaths(): string[] {
  return [...pages.map((page) => page.path), '/404'];
}

export function sitemapXml(): string {
  const body = pages
    .map((page) => `  <url><loc>${canonical(page.path)}</loc></url>`)
    .join('\n');
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    body,
    '</urlset>',
    '',
  ].join('\n');
}
