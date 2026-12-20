import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { businessCatalog } from '#/lib/business.ts';
import { codehuan } from '#/lib/codehuan.ts';
import { featuredPosts } from '#/lib/posts.ts';
import { featuredProjects } from '#/lib/projects.ts';

describe('首页内容数据', () => {
  test('业务清单含 invest-path-sim', () => {
    assert.equal(
      businessCatalog.some((item) => item.id === 'invest-path-sim'),
      true,
    );
  });

  test('业务清单含 toolbox', () => {
    assert.equal(
      businessCatalog.some((item) => item.id === 'toolbox'),
      true,
    );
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
