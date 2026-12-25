import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, test } from 'node:test';
import { businessCatalog } from '#/lib/business.ts';
import { featuredBusinesses } from '#/lib/businesses.ts';
import { codehuan } from '#/lib/codehuan.ts';
import { homeLatestPostSummariesFor } from '#/lib/locale-data.ts';
import { featuredPosts, HOME_LATEST_POSTS_LIMIT } from '#/lib/posts.ts';
import { featuredProjects } from '#/lib/projects.ts';

const siteHomeSource = readFileSync(
  new URL('./site-home.tsx', import.meta.url),
  'utf8',
);
const enHomeSource = readFileSync(
  new URL('./en-home.tsx', import.meta.url),
  'utf8',
);

describe('首页内容数据', () => {
  test('业务清单至少有 1 项且每项有 id', () => {
    assert.equal(businessCatalog.length >= 1, true);
    assert.equal(
      businessCatalog.every((item) => item.id.length > 0),
      true,
    );
  });

  test('精选业务列表非空', () => {
    assert.equal(featuredBusinesses.length >= 1, true);
  });

  test('精选项目全部带 featured', () => {
    assert.equal(
      featuredProjects.every((item) => item.featured),
      true,
    );
  });

  test('精选文章全部带 featured', () => {
    assert.equal(
      featuredPosts.every((post) => post.featured),
      true,
    );
  });

  test('快捷入口含 /about', () => {
    assert.equal(
      codehuan.quickLinks.some((item) => item.url === '/about'),
      true,
    );
  });

  test('首页 loader 使用 homeLatestPostSummariesFor(locale) 限制最新文章数量', () => {
    assert.equal(
      siteHomeSource.includes('posts: homeLatestPostSummariesFor(locale)'),
      true,
    );
  });

  test('英文首页复用中文首页的 loader 与组件', () => {
    assert.equal(
      enHomeSource.includes(
        "export { default, loader, meta } from './site-home.tsx';",
      ),
      true,
    );
  });

  test('首页最新文章区块保留跳转到文章列表的入口', () => {
    const sectionStart = siteHomeSource.indexOf(
      'siteText.latestWritingHeading',
    );
    assert.ok(sectionStart >= 0, '未找到 latestWritingHeading');
    const sectionEnd = siteHomeSource.indexOf('</section>', sectionStart);
    assert.ok(sectionEnd > sectionStart, '未找到最新文章 section 结束标签');
    const section = siteHomeSource.slice(sectionStart, sectionEnd);
    assert.equal(section.includes("href('/writing')"), true);
    assert.equal(section.includes('siteText.allWritingMore'), true);
  });

  test('中英文首页最新文章返回篇数不超过上限且 slug 一致', () => {
    const zhLatest = homeLatestPostSummariesFor('zh');
    const enLatest = homeLatestPostSummariesFor('en');
    assert.equal(zhLatest.length <= HOME_LATEST_POSTS_LIMIT, true);
    assert.deepEqual(
      enLatest.map((post) => post.slug),
      zhLatest.map((post) => post.slug),
    );
  });
});
