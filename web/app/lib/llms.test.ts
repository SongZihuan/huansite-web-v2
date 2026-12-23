import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { businesses } from './businesses.ts';
import { llmsTxt, productLlmsSummary } from './llms.ts';
import { canonical, sitemapPages } from './pages.ts';
import { posts } from './posts.ts';
import { siteIdentity } from './site-identity.ts';

describe('llms.txt 生成', () => {
  test('包含站名、官网页面、全部文章链接和办公室入口', () => {
    const content = llmsTxt();
    assert.equal(content.startsWith(`# ${siteIdentity.name}`), true);
    assert.equal(content.includes('https://song-zh.com/about'), true);
    assert.equal(content.includes('https://song-zh.com/businesses'), true);
    assert.equal(content.includes('https://song-zh.com/projects'), true);
    assert.equal(content.includes('https://song-zh.com/writing'), true);
    assert.equal(content.includes('https://song-zh.com/privacy'), true);
    assert.equal(content.includes('https://song-zh.com/office'), true);
    assert.equal(content.includes('https://song-zh.com/en'), true);
    assert.equal(content.includes('## English'), true);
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

  test('开头的引用段以法定名 profile.person.legalName 起句', () => {
    const summary = llmsTxt()
      .split('\n')
      .find((line) => line.startsWith('> '));
    assert.equal(summary?.startsWith(`> ${siteIdentity.legalName}`), true);
  });

  test('已上线产品列表包含同步后的业务名称与规范地址', () => {
    const products = llmsTxt().split('## 已上线产品\n\n')[1]?.split('\n\n')[0];
    for (const item of businesses) {
      assert.equal(products?.includes(`- [${item.name}](${item.url}):`), true);
    }
    assert.equal(products?.includes('?utm_'), false);
  });

  test('tagline 与 description 相同时说明只保留一遍', () => {
    assert.equal(
      productLlmsSummary(
        '在浏览器里使用常用小工具',
        '在浏览器里使用常用小工具',
      ),
      '在浏览器里使用常用小工具',
    );
  });

  test('去掉末尾句号后 tagline 与 description 相同则不重复拼接', () => {
    assert.equal(
      productLlmsSummary(
        '在浏览器里使用常用小工具。',
        '在浏览器里使用常用小工具',
      ),
      '在浏览器里使用常用小工具。',
    );
  });

  test('description 为空时只输出 tagline', () => {
    assert.equal(
      productLlmsSummary('在浏览器里使用常用小工具', '  '),
      '在浏览器里使用常用小工具',
    );
  });

  test('tagline 与 description 不同时按原格式拼接', () => {
    assert.equal(productLlmsSummary('短句', '更长的说明'), '短句。更长的说明');
  });

  test('description 与 tagline 相同时 llms.txt 不含重复拼接', () => {
    const products = llmsTxt().split('## 已上线产品\n\n')[1]?.split('\n\n')[0];
    for (const item of businesses) {
      if (item.tagline.trim() !== item.description.trim()) continue;
      assert.equal(
        products?.includes(`${item.tagline}。${item.description}`),
        false,
        item.id,
      );
    }
  });

  test('开头引用段含 profile.person.role', () => {
    const summary = llmsTxt()
      .split('\n')
      .find((line) => line.startsWith('> '));
    assert.equal(summary?.includes(siteIdentity.role), true);
  });

  test('开头引用段含 profile.person.location', () => {
    const summary = llmsTxt()
      .split('\n')
      .find((line) => line.startsWith('> '));
    assert.equal(summary?.includes(siteIdentity.location), true);
  });

  test('开头引用段含 codehuan.receptionist.name', () => {
    const summary = llmsTxt()
      .split('\n')
      .find((line) => line.startsWith('> '));
    assert.equal(summary?.includes(siteIdentity.receptionist), true);
  });

  test('遵守人设与叫法统一口径：不含中点及废弃称呼', () => {
    const content = llmsTxt();
    assert.equal(content.includes('·'), false);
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
