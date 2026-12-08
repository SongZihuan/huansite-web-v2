import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { posts } from '../../app/lib/posts.ts';
import { ogCardSpecs, renderOgCardHtml } from './og.ts';

describe('OG 分享图清单与模板', () => {
  test('包含默认分享图和每篇长文的分享图', () => {
    const specs = ogCardSpecs();
    assert.equal(specs.length, 1 + posts.length);
    assert.equal(specs[0]?.filePath, 'og/default.png');
    for (const post of posts) {
      assert.equal(
        specs.some((spec) => spec.filePath === `og/writing-${post.slug}.png`),
        true,
        post.slug,
      );
    }
  });

  test('HTML 模板包含官网深蓝配色和转义后的标题', () => {
    const html = renderOgCardHtml({
      filePath: 'og/test.png',
      badge: '技术长文',
      title: 'A < B & C',
      subtitle: '摘要',
      footerNote: '注脚',
    });
    assert.equal(html.includes('#002f6c'), true);
    assert.equal(html.includes('A &lt; B &amp; C'), true);
  });
});
