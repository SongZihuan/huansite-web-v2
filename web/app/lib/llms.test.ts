import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import config from '#config' with { type: 'json' };
import { llmsTxt } from './llms.ts';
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

  test('遵守人设与叫法统一口径：不含中点、法定名及废弃称呼', () => {
    const content = llmsTxt();
    assert.equal(content.includes('·'), false);
    assert.equal(content.includes(config.site.legalName), false);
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
