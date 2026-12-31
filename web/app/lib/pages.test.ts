import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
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
import { findPost, postModifiedAt, posts } from './posts.ts';
import { siteIdentity } from './site-identity.ts';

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
      '/businesses',
      '/projects',
      '/writing',
      '/privacy',
      '/office',
      '/office/floor',
      '/office/chat',
      '/office/projects',
      '/404',
      '/en',
      '/en/about',
      '/en/businesses',
      '/en/projects',
      '/en/writing',
      '/en/privacy',
      '/en/office',
      '/en/office/floor',
      '/en/office/chat',
      '/en/office/projects',
    ]) {
      assert.equal(paths.includes(expected), true, expected);
    }
    for (const post of posts) {
      assert.equal(paths.includes(`/writing/${post.slug}`), true, post.slug);
      assert.equal(paths.includes(`/en/writing/${post.slug}`), true, post.slug);
      assert.equal(
        paths.includes(`/office/writing/${post.slug}`),
        true,
        post.slug,
      );
      assert.equal(
        paths.includes(`/en/office/writing/${post.slug}`),
        true,
        post.slug,
      );
    }
  });

  test('与官网重复的 3D 页 canonical 指向官网对应页', () => {
    const officeProjects = pageByPath('/office/projects');
    const firstPost = posts[0];
    assert.ok(firstPost);
    const officePost = pageByPath(`/office/writing/${firstPost.slug}`);
    const officeFloor = pageByPath('/office/floor');
    assert.equal(
      officeProjects ? pageCanonical(officeProjects) : null,
      'https://song-zh.com/projects',
    );
    assert.equal(
      officePost ? pageCanonical(officePost) : null,
      `https://song-zh.com/writing/${firstPost.slug}`,
    );
    assert.equal(
      officeFloor ? pageCanonical(officeFloor) : null,
      'https://song-zh.com/office',
    );
  });

  test('sitemap 包含官网页、全部文章、英文静态页、/office 与 /office/chat 且使用文章发布日期作为 lastmod，不含 404 与重复 3D 页', () => {
    const xml = sitemapXml();
    assert.equal(xml.includes('<loc>https://song-zh.com/</loc>'), true);
    assert.equal(xml.includes('<loc>https://song-zh.com/about</loc>'), true);
    assert.equal(
      xml.includes('<loc>https://song-zh.com/businesses</loc>'),
      true,
    );
    assert.equal(xml.includes('<loc>https://song-zh.com/projects</loc>'), true);
    assert.equal(xml.includes('<loc>https://song-zh.com/writing</loc>'), true);
    assert.equal(xml.includes('<loc>https://song-zh.com/privacy</loc>'), true);
    for (const post of posts) {
      assert.equal(
        xml.includes(
          `<loc>https://song-zh.com/writing/${post.slug}</loc>\n    <lastmod>${postModifiedAt(post)}</lastmod>`,
        ),
        true,
        post.slug,
      );
    }
    const latest = posts
      .map((post) => postModifiedAt(post))
      .filter((value): value is string => !!value)
      .sort()
      .at(-1);
    assert.equal(
      xml.includes(
        `<loc>https://song-zh.com/writing</loc>\n    <lastmod>${latest}</lastmod>`,
      ),
      true,
    );
    assert.equal(xml.includes('<loc>https://song-zh.com/office</loc>'), true);
    assert.equal(
      xml.includes('<loc>https://song-zh.com/office/chat</loc>'),
      true,
    );
    assert.equal(/<lastmod>\d{4}-\d{2}-\d{2}<\/lastmod>/.test(xml), true);
    assert.equal(xml.includes('/404'), false);
    assert.equal(xml.includes('/office/projects'), false);
    assert.equal(xml.includes('/office/floor'), false);
    assert.equal(xml.includes('/office/writing/'), false);
    assert.equal(
      xml.includes('<loc>https://song-zh.com/en/office</loc>'),
      true,
    );
    assert.equal(
      xml.includes('<loc>https://song-zh.com/en/office/chat</loc>'),
      true,
    );
    assert.equal(xml.includes('/en/office/floor'), false);
    assert.equal(xml.includes('/en/office/projects'), false);
    const englishArticles = posts.filter((post) => post.enAvailable === true);
    assert.equal(
      sitemapPages().length,
      8 + posts.length + 6 + 2 + englishArticles.length,
    );
  });

  test('sitemap 收录英文静态页', () => {
    const xml = sitemapXml();
    for (const path of [
      '/en',
      '/en/about',
      '/en/businesses',
      '/en/projects',
      '/en/writing',
      '/en/privacy',
    ]) {
      assert.equal(xml.includes(`<loc>https://song-zh.com${path}</loc>`), true);
    }
  });

  test('有英文稿的文章进入英文 sitemap', () => {
    const xml = sitemapXml();
    for (const post of posts.filter((item) => item.enAvailable === true)) {
      assert.equal(
        xml.includes(`<loc>https://song-zh.com/en/writing/${post.slug}</loc>`),
        true,
        post.slug,
      );
    }
  });

  test('缺少英文稿的文章不进入英文 sitemap', () => {
    const xml = sitemapXml();
    for (const post of posts.filter((item) => item.enAvailable !== true)) {
      assert.equal(xml.includes(`/en/writing/${post.slug}`), false, post.slug);
    }
  });

  test('官网主导航是首页、关于、业务、项目、文章、办公室', () => {
    assert.deepEqual(
      navPages().map((page) => [page.path, page.navLabel]),
      [
        ['/', '首页'],
        ['/about', '关于'],
        ['/businesses', '业务'],
        ['/projects', '项目'],
        ['/writing', '文章'],
        ['/office', '办公室'],
      ],
    );
  });

  test('页面标题与描述不含已废弃叫法和写死计数', () => {
    const forbidden = ['长文', '关于我', '公司', '创始人', '40 个', '4 篇'];
    for (const page of pages) {
      const combined = `${page.title} ${page.description} ${page.shortDescription}`;
      for (const word of forbidden) {
        assert.equal(
          combined.includes(word),
          false,
          `${page.path} 不应含「${word}」`,
        );
      }
    }
  });

  test('所有页面标题唯一', () => {
    const titles = pages.map((page) => page.title);
    assert.equal(new Set(titles).size, titles.length);
  });

  test('标题、长描述和短描述都不含中点或竖线', () => {
    for (const page of pages) {
      for (const value of [
        page.title,
        page.description,
        page.shortDescription,
      ]) {
        assert.equal(/[·|]/.test(value), false, `${page.path} ${value}`);
      }
    }
  });

  test('首页 title 是「站名 - 独立开发者法定名的数字空间」', () => {
    assert.equal(
      pageByPath('/')?.title,
      `${siteIdentity.name} - 独立开发者${siteIdentity.legalName}的数字空间`,
    );
  });

  test('除首页 title 外，页面标题与描述不含法定名', () => {
    const texts = pages.flatMap((page) => [
      ...(page.path === '/' ? [] : [page.title]),
      page.description,
      page.shortDescription,
    ]);
    assert.deepEqual(
      texts.filter((text) => text?.includes(siteIdentity.legalName)),
      [],
    );
  });

  test('文章页标题以空格连字符接站名', () => {
    const post = posts[0];
    assert.ok(post);
    const expected = `${post.seoTitle ?? post.title} - ${siteIdentity.name}`;
    assert.equal(pageByPath(`/writing/${post.slug}`)?.title, expected);
    assert.equal(findPost('missing'), undefined);
  });

  test('有 seoTitle 的文章页 title 用 seoTitle 接站名，文章 title 本身不变', () => {
    const post = posts.find((item) => item.seoTitle);
    assert.ok(post?.seoTitle);
    assert.equal(
      pageByPath(`/writing/${post.slug}`)?.title,
      `${post.seoTitle} - ${siteIdentity.name}`,
    );
    assert.equal(post.title === post.seoTitle, false);
  });

  test('文章页的 description 是 metaDescription，与页面可见导语 description 分开', () => {
    for (const post of posts) {
      const page = pageByPath(`/writing/${post.slug}`);
      assert.equal(page?.description, post.metaDescription, post.slug);
      assert.notEqual(page?.description, post.description, post.slug);
    }
  });

  test('文章页的 shortDescription 来自文章数据', () => {
    for (const post of posts) {
      assert.equal(
        pageByPath(`/writing/${post.slug}`)?.shortDescription,
        post.shortDescription,
        post.slug,
      );
    }
  });

  test('每个页面的短描述都比长描述短', () => {
    for (const page of pages) {
      assert.equal(
        page.shortDescription.length < page.description.length,
        true,
        page.path,
      );
    }
  });

  test('/office/chat 的 canonical 指向自身且进 sitemap', () => {
    const chat = pageByPath('/office/chat');
    assert.equal(
      chat ? pageCanonical(chat) : null,
      'https://song-zh.com/office/chat',
    );
    assert.equal(chat?.inSitemap, true);
  });
});
