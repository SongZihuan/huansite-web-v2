import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import config from '#config' with { type: 'json' };
import { llmsTxt } from './llms.ts';
import { posts } from './posts.ts';

describe('llms.txt 生成', () => {
  test('包含站名、官网页面、全部长文链接和 3D 办公室入口', () => {
    const content = llmsTxt();
    assert.equal(content.startsWith(`# ${config.site.name}`), true);
    assert.equal(content.includes('https://song-zh.com/about'), true);
    assert.equal(content.includes('https://song-zh.com/projects'), true);
    assert.equal(content.includes('https://song-zh.com/writing'), true);
    assert.equal(content.includes('https://song-zh.com/office'), true);
    for (const post of posts) {
      assert.equal(
        content.includes(`https://song-zh.com/writing/${post.slug}`),
        true,
        post.slug,
      );
    }
  });

  test('遵守人设口径：不含中点分隔符与法定名', () => {
    const content = llmsTxt();
    assert.equal(content.includes('·'), false);
    assert.equal(content.includes(config.site.legalName), false);
    assert.equal(content.includes('广州'), true);
    assert.equal(content.includes('小码'), true);
  });
});
