import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import config from '#config' with { type: 'json' };
import { llmsTxt } from './llms.ts';
import { canonical, sitemapPages } from './pages.ts';
import { posts } from './posts.ts';

describe('llms.txt 生成', () => {
  test('包含站名、官网页面、全部文章链接和办公室入口', () => {
    const content = llmsTxt();
    assert.equal(content.startsWith(`# ${config.site.name}`), true);
    assert.equal(content.includes('https://song-zh.com/about'), true);
    assert.equal(content.includes('https://song-zh.com/projects'), true);
    assert.equal(content.includes('https://song-zh.com/writing'), true);
    assert.equal(content.includes('https://song-zh.com/privacy'), true);
    assert.equal(content.includes('https://song-zh.com/office'), true);
    for (const post of posts) {
      assert.equal(
        content.includes(`https://song-zh.com/writing/${post.slug}`),
        true,
        post.slug,
      );
    }
  });

  test('站内页面清单与 sitemap 完全一致', () => {
    const siteLinks = [
      ...llmsTxt().matchAll(/\]\((https:\/\/song-zh\.com[^)]*)\)/g),
    ].map((match) => match[1]);
    assert.deepEqual(
      [...new Set(siteLinks)].sort(),
      sitemapPages()
        .map((page) => canonical(page.path))
        .sort(),
    );
  });

  test('页面说明是各页的长描述', () => {
    const content = llmsTxt();
    for (const page of sitemapPages()) {
      assert.equal(content.includes(page.description), true, page.path);
    }
  });

  test('开头的引用段以法定名 config.site.legalName 起句', () => {
    const summary = llmsTxt()
      .split('\n')
      .find((line) => line.startsWith('> '));
    assert.equal(summary?.startsWith(`> ${config.site.legalName}`), true);
  });

  test('已上线产品列表包含不带 UTM 的小桓工具箱链接', () => {
    const products = llmsTxt().split('## 已上线产品\n\n')[1]?.split('\n\n')[0];
    assert.equal(
      products?.includes(
        '- [小桓工具箱](https://tools.song-zh.com): 图片压缩、JSON 格式化等在浏览器本地完成的小工具，免登录。',
      ),
      true,
    );
    assert.equal(products?.includes('tools.song-zh.com/?utm_'), false);
  });

  test('遵守人设与叫法统一口径：不含中点及废弃称呼', () => {
    const content = llmsTxt();
    assert.equal(content.includes('·'), false);
    assert.equal(content.includes('广州'), true);
    assert.equal(content.includes('小码'), true);
    for (const forbidden of [
      '长文',
      '关于我',
      '公司',
      '创始人',
      'CC BY 4.0',
      '40 个',
      '4 篇',
    ]) {
      assert.equal(
        content.includes(forbidden),
        false,
        `llms.txt 不应含「${forbidden}」`,
      );
    }
  });
});
