import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { backgroundProfile } from './background.ts';
import { siteLocation } from './background-location.ts';
import { catalog } from './catalog.ts';
import { navPages, pages } from './pages.ts';
import { hasPost, sortedPostSummaries } from './post-summaries.ts';
import { sortedPosts } from './posts.ts';
import { projectList } from './project-list.ts';
import { siteNavItems, staticPageByPath, staticPages } from './site-meta.ts';

describe('轻量页面与数据切片一致性', () => {
  test('siteNavItems 的路径与文案与 navPages 一致', () => {
    assert.deepEqual(
      siteNavItems.map((item) => [item.path, item.navLabel]),
      navPages().map((item) => [item.path, item.navLabel]),
    );
  });

  test('staticPages 中每条静态页的标题和描述都与 pages 一致', () => {
    for (const item of staticPages) {
      const full = pages.find((page) => page.path === item.path);
      assert.deepEqual(
        { title: item.title, description: item.description },
        { title: full?.title, description: full?.description },
      );
    }
  });

  test('staticPageByPath 查找不存在的路径返回 undefined', () => {
    assert.equal(staticPageByPath('/unknown'), undefined);
  });

  test('sortedPostSummaries 的顺序与元数据和 sortedPosts 一致', () => {
    assert.deepEqual(
      sortedPostSummaries.map((post) => ({
        slug: post.slug,
        title: post.title,
        description: post.description,
        publishedAt: post.publishedAt,
      })),
      sortedPosts.map((post) => ({
        slug: post.slug,
        title: post.title,
        description: post.description,
        publishedAt: post.publishedAt,
      })),
    );
  });

  test('hasPost 对已知文章返回 true，未知文章返回 false', () => {
    assert.equal(
      hasPost('my-tech-stack') && !hasPost('non-existent-post'),
      true,
    );
  });

  test('projectList 与 catalog 的仓库数量、顺序与名称一致', () => {
    assert.deepEqual(
      projectList.map((item) => [item.id, item.name, item.category]),
      catalog.map((item) => [item.id, item.name, item.category]),
    );
  });

  test('siteLocation 与 backgroundProfile.location 一致', () => {
    assert.equal(siteLocation, backgroundProfile.location);
  });
});
