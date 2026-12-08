import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import config from '#config' with { type: 'json' };
import {
  canonical,
  navPages,
  pageByPath,
  pageCanonical,
  pages,
  prerenderPaths,
  sitemapPages,
  sitemapXml,
} from './pages.ts';
import { findPost } from './posts.ts';

describe('页面清单', () => {
  test('规范地址使用 https://song-zh.com', () => {
    assert.equal(canonical('/'), 'https://song-zh.com/');
    assert.equal(canonical('/about'), 'https://song-zh.com/about');
    assert.equal(canonical('/office'), 'https://song-zh.com/office');
  });

  test('预渲染包含所有官网页、3D 子页和 /404', () => {
    const paths = prerenderPaths();
    for (const expected of [
      '/',
      '/about',
      '/projects',
      '/writing',
      '/writing/indie-developer-agent',
      '/writing/my-tech-stack',
      '/writing/k8s-declarative-programming',
      '/writing/programming-languages',
      '/office',
      '/office/floor',
      '/office/chat',
      '/office/projects',
      '/office/writing/indie-developer-agent',
      '/404',
    ]) {
      assert.equal(paths.includes(expected), true, expected);
    }
  });

  test('与官网重复的 3D 页 canonical 指向官网对应页', () => {
    const officeProjects = pageByPath('/office/projects');
    const officePost = pageByPath('/office/writing/programming-languages');
    const officeFloor = pageByPath('/office/floor');
    assert.equal(
      officeProjects ? pageCanonical(officeProjects) : null,
      'https://song-zh.com/projects',
    );
    assert.equal(
      officePost ? pageCanonical(officePost) : null,
      'https://song-zh.com/writing/programming-languages',
    );
    assert.equal(
      officeFloor ? pageCanonical(officeFloor) : null,
      'https://song-zh.com/office',
    );
  });

  test('sitemap 包含官网页、四篇长文和 /office 且带 lastmod，不含 404 与重复 3D 页', () => {
    const xml = sitemapXml();
    assert.equal(xml.includes('<loc>https://song-zh.com/</loc>'), true);
    assert.equal(xml.includes('<loc>https://song-zh.com/about</loc>'), true);
    assert.equal(xml.includes('<loc>https://song-zh.com/projects</loc>'), true);
    assert.equal(xml.includes('<loc>https://song-zh.com/writing</loc>'), true);
    assert.equal(
      xml.includes(
        '<loc>https://song-zh.com/writing/indie-developer-agent</loc>',
      ),
      true,
    );
    assert.equal(xml.includes('<loc>https://song-zh.com/office</loc>'), true);
    assert.equal(/<lastmod>\d{4}-\d{2}-\d{2}<\/lastmod>/.test(xml), true);
    assert.equal(xml.includes('/404'), false);
    assert.equal(xml.includes('/office/projects'), false);
    assert.equal(xml.includes('/office/writing/'), false);
    assert.equal(sitemapPages().length, 9);
  });

  test('官网主导航是首页、关于我、项目、长文、3D 办公室', () => {
    assert.deepEqual(
      navPages().map((page) => [page.path, page.navLabel]),
      [
        ['/', '首页'],
        ['/about', '关于我'],
        ['/projects', '项目'],
        ['/writing', '长文'],
        ['/office', '3D 办公室'],
      ],
    );
  });

  test('所有页面标题唯一且不含中点或竖线', () => {
    const titles = pages.map((page) => page.title);
    assert.equal(new Set(titles).size, titles.length);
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

  test('长文页标题以空格连字符接站名', () => {
    assert.equal(
      pageByPath('/writing/indie-developer-agent')?.title,
      `新自由开发者如何适应 Agent 开发？ - ${config.site.name}`,
    );
    assert.equal(findPost('missing'), undefined);
  });
});
