import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { findPost, postPath, posts, tableOfContents } from './posts.ts';

describe('长文', () => {
  test('每篇长文的分节 id 在本篇内不重复', () => {
    for (const post of posts) {
      const ids = tableOfContents(post).flatMap((entry) => [
        entry.id,
        ...entry.children.map((child) => child.id),
      ]);
      assert.equal(new Set(ids).size, ids.length, post.slug);
    }
  });

  test('anchor 的地址是 /writing/anchor', () => {
    const post = findPost('anchor');
    assert.ok(post);
    assert.equal(postPath(post), '/writing/anchor');
  });

  test('目录把 h3 小节放在所属 h2 的 children 里', () => {
    const toc = tableOfContents({
      sections: [
        {
          id: 'a',
          heading: '甲',
          paragraphs: [],
          subsections: [{ id: 'a-1', heading: '甲一', paragraphs: [] }],
        },
        { id: 'b', heading: '乙', paragraphs: [] },
      ],
    });
    assert.deepEqual(
      toc.map((entry) => [entry.id, entry.children.map((child) => child.id)]),
      [
        ['a', ['a-1']],
        ['b', []],
      ],
    );
  });
});
