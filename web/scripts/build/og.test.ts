import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { posts } from '../../app/lib/posts.ts';
import { ogCardSpecs, renderOgCardHtml } from './og.ts';

describe('OG 分享图清单与模板', () => {
  test('包含默认分享图和每篇文章的分享图，且不含废弃称呼与写死计数', () => {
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
    for (const spec of specs) {
      const combined = `${spec.badge} ${spec.title} ${spec.subtitle} ${spec.footerNote}`;
      for (const word of ['长文', '创始人', 'CC BY 4.0', '40 个', '4 篇']) {
        assert.equal(
          combined.includes(word),
          false,
          `${spec.filePath} ${word}`,
        );
      }
    }
  });

  test('HTML 模板包含官网深蓝配色、转义后的标题与传入的头像', () => {
    const html = renderOgCardHtml(
      {
        filePath: 'og/test.png',
        badge: '技术文章',
        title: 'A < B & C',
        subtitle: '摘要',
        footerNote: '注脚',
      },
      { logoSrc: 'data:image/png;base64,abc' },
    );
    assert.equal(html.includes('#002f6c'), true);
    assert.equal(html.includes('A &lt; B &amp; C'), true);
    assert.equal(html.includes('data:image/png;base64,abc'), true);
  });
});
