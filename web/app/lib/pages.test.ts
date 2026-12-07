import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import config from '#config' with { type: 'json' };
import {
  canonical,
  pageByPath,
  pages,
  prerenderPaths,
  sitemapXml,
} from './pages.ts';
import { findPost } from './posts.ts';

describe('页面清单', () => {
  test('规范地址使用 https://song-zh.com', () => {
    assert.equal(canonical('/'), 'https://song-zh.com/');
    assert.equal(canonical('/office'), 'https://song-zh.com/office');
  });

  test('预渲染包含五个页面和 /404', () => {
    assert.deepEqual(prerenderPaths(), [
      '/',
      '/office',
      '/chat',
      '/projects',
      '/writing/anchor',
      '/404',
    ]);
  });

  test('sitemap 只列出可索引页面的 loc', () => {
    const xml = sitemapXml();
    assert.equal(xml.includes('https://song-zh.com/writing/anchor'), true);
    assert.equal(xml.includes('/404'), false);
  });

  test('首页标题是站名、空格连字符和人物的数字空间', () => {
    assert.equal(
      pageByPath('/')?.title,
      `${config.site.name} - ${config.site.person}的数字空间`,
    );
  });

  test('内容页标题是页面名、空格连字符和站名', () => {
    assert.deepEqual(
      ['/office', '/chat', '/projects', '/writing/anchor'].map(
        (path) => pageByPath(path)?.title,
      ),
      [
        `办公室 - ${config.site.name}`,
        `对话 - ${config.site.name}`,
        `项目 - ${config.site.name}`,
        `数字锚点 - ${config.site.name}`,
      ],
    );
  });

  test('页面标题不含中点或竖线', () => {
    assert.equal(
      pages.some(
        (page) => page.title.includes('·') || page.title.includes('|'),
      ),
      false,
    );
  });

  test('页面描述用对外称呼，不含「子桓」', () => {
    assert.equal(
      pages.some((page) => page.description.includes('子桓')),
      false,
    );
  });

  test('示例长文的 slug 是 anchor', () => {
    assert.equal(findPost('anchor')?.title, '数字锚点');
    assert.equal(
      (pageByPath('/writing/anchor')?.description.length ?? 0) > 0,
      true,
    );
    assert.equal(findPost('missing'), undefined);
  });
});
