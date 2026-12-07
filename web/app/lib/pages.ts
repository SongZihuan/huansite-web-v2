import config from '#config' with { type: 'json' };
import { postPath, posts } from './posts.ts';

export const siteUrl = config.site.url;

export type Page = {
  path: string;
  title: string;
  description: string;
  navLabel?: string;
};

const person = config.site.person;

export const pages: readonly Page[] = [
  {
    path: '/',
    title: `${config.site.name} - ${person}的数字空间`,
    description: `${person}的个人数字锚点。深夜工位上留着一封委托信，点亮主屏就能钻进他的办公室。`,
    navLabel: '首页',
  },
  {
    path: '/office',
    title: `办公室 - ${config.site.name}`,
    description: `${person}的开放式办公室。每项业务一位数字员工，点一下就能看业务简介和站点。`,
    navLabel: '办公室',
  },
  {
    path: '/chat',
    title: `对话 - ${config.site.name}`,
    description: `在办公室前台和${person}的数字分身对话，问问${person}、业务和开源项目，或者从这里读长文。`,
    navLabel: '对话',
  },
  {
    path: '/projects',
    title: `项目 - ${config.site.name}`,
    description: `前台旁的项目电脑。${person}的开源项目排在一个访达窗口里，可按分组和语言筛选。`,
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
