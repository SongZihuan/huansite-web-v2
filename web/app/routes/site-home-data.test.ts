import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { businessCatalog } from '#/lib/business.ts';
import { featuredBusinesses } from '#/lib/businesses.ts';
import { codehuan } from '#/lib/codehuan.ts';
import { featuredPosts } from '#/lib/posts.ts';
import { featuredProjects } from '#/lib/projects.ts';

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
});
