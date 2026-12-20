import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { navPages, pages } from './pages.ts';
import { sortedPostSummaries, sortedPosts } from './posts.ts';
import { siteIdentity } from './site-identity.ts';
import {
  requireStaticPage,
  siteNavItems,
  staticPageByPath,
  staticPages,
} from './site-meta.ts';

describe('轻量页面元信息与文章摘要一致性', () => {
  test('siteNavItems 的路径与文案与 navPages 一致', () => {
    assert.deepEqual(
      siteNavItems.map((item) => [item.path, item.navLabel]),
      navPages().map((item) => [item.path, item.navLabel]),
    );
  });

  test('staticPages 中每条静态页的标题、长描述和短描述都与 pages 一致', () => {
    for (const item of staticPages) {
      const full = pages.find((page) => page.path === item.path);
      assert.deepEqual(
        {
          title: item.title,
          description: item.description,
          shortDescription: item.shortDescription,
        },
        {
          title: full?.title,
          description: full?.description,
          shortDescription: full?.shortDescription,
        },
      );
    }
  });

  test('staticPageByPath 查找不存在的路径返回 undefined', () => {
    assert.equal(staticPageByPath('/unknown'), undefined);
  });

  test('requireStaticPage 查找不存在的路径会抛错', () => {
    assert.throws(() => requireStaticPage('/unknown'));
  });

  test('/office 的 title 是「办公室 - 站名」', () => {
    assert.equal(
      requireStaticPage('/office').title,
      `办公室 - ${siteIdentity.name}`,
    );
  });

  test('sortedPostSummaries 的顺序与元数据和 sortedPosts 一致且不含正文', () => {
    assert.deepEqual(
      sortedPostSummaries,
      sortedPosts.map((post) => ({
        slug: post.slug,
        title: post.title,
        description: post.description,
        ...(post.publishedAt ? { publishedAt: post.publishedAt } : {}),
        ...(post.updatedAt ? { updatedAt: post.updatedAt } : {}),
      })),
    );
  });
});
