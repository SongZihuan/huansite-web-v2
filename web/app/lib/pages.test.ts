import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { canonical, pageByPath, prerenderPaths, sitemapXml } from './pages.ts';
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

  test('示例长文的 slug 是 anchor', () => {
    assert.equal(findPost('anchor')?.title, '数字锚点');
    assert.equal(
      (pageByPath('/writing/anchor')?.description.length ?? 0) > 0,
      true,
    );
    assert.equal(findPost('missing'), undefined);
  });
});
