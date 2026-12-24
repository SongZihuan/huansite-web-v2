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

  test('/office 的 title 插值前台接待员与站名', () => {
    assert.equal(
      requireStaticPage('/office').title,
      `线上 3D 办公室与${siteIdentity.receptionist}前台 - ${siteIdentity.name}`,
    );
  });

  test('/office 的 title 不少于 15 个字符', () => {
    assert.equal(requireStaticPage('/office').title.length >= 15, true);
  });

  test('/office 的 title 不含 AI 字样', () => {
    assert.equal(requireStaticPage('/office').title.includes('AI'), false);
  });

  test('关于页 title 插值对外称呼与站名', () => {
    assert.equal(
      requireStaticPage('/about').title,
      `关于${siteIdentity.person}的经历与业务 - ${siteIdentity.name}`,
    );
  });

  test('首页长描述以对外称呼起句', () => {
    assert.equal(
      requireStaticPage('/').description.startsWith(siteIdentity.person),
      true,
    );
  });

  test('首页长描述含前台接待员', () => {
    assert.equal(
      requireStaticPage('/').description.includes(siteIdentity.receptionist),
      true,
    );
  });

  test('隐私政策长描述插值站名', () => {
    assert.equal(
      requireStaticPage('/privacy').description.includes(siteIdentity.name),
      true,
    );
  });

  test('/office/chat 的 title 插值前台接待员与站名', () => {
    assert.equal(
      requireStaticPage('/office/chat').title,
      `和 AI 前台${siteIdentity.receptionist}对话 - ${siteIdentity.name}`,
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
        ...(post.category ? { category: post.category } : {}),
      })),
    );
  });
});
