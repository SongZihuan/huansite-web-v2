import config from '#config' with { type: 'json' };
import { postPath, posts } from './posts.ts';

export const siteUrl = config.site.url;

export type Page = {
  path: string;
  title: string;
  description: string;
  navLabel?: string;
};

export const pages: readonly Page[] = [
  {
    path: '/',
    title: config.site.name,
    description:
      '子桓的个人数字锚点。从深夜工位钻进代码世界，去看开源项目、长文和数字分身。',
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
    description:
      '和子桓的数字分身对话，问问子桓、业务和开源项目，或者从这里进入长文。',
    navLabel: '对话',
  },
  {
    path: '/projects',
    title: `项目 - ${config.site.name}`,
    description: '子桓的开源项目，排在一个访达窗口里，可按分组和语言筛选。',
    navLabel: '项目',
  },
  ...posts.map((post) => ({
    path: postPath(post),
    title: `${post.title} - ${config.site.name}`,
    description: post.description,
  })),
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
