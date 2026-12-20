import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import {
  featuredPosts,
  findPost,
  latestPostDate,
  postNeighbors,
  postPath,
  posts,
  sortedPosts,
  tableOfContents,
} from './posts.ts';

describe('文章', () => {
  test('每篇文章的分节 id 在本篇内不重复', () => {
    for (const post of posts) {
      const ids = tableOfContents(post).flatMap((entry) => [
        entry.id,
        ...entry.children.map((child) => child.id),
      ]);
      assert.equal(new Set(ids).size, ids.length, post.slug);
    }
  });

  test('indie-developer-agent 的地址是 /writing/indie-developer-agent', () => {
    const post = findPost('indie-developer-agent');
    assert.ok(post);
    assert.equal(postPath(post), '/writing/indie-developer-agent');
  });

  test('有导语的长文目录不包含「开头」', () => {
    for (const slug of [
      'indie-developer-agent',
      'my-tech-stack',
      'k8s-declarative-programming',
    ]) {
      const post = findPost(slug);
      assert.equal(
        tableOfContents(post ?? { sections: [] }).some(
          (entry) => entry.heading === '开头',
        ),
        false,
        slug,
      );
    }
  });

  test('Lisp 的特点是 4 项有序列表', () => {
    const post = findPost('programming-languages');
    const lisp = post?.sections.find((section) =>
      section.heading.startsWith('Lisp'),
    );
    const points = lisp?.subsections?.find(
      (section) => section.heading === '特点',
    );
    const items = (points?.markdown ?? '')
      .split('\n')
      .filter((line) => /^\d+\.\s+/.test(line));
    assert.equal(items.length, 4);
  });

  test('indie-developer-agent 保留原章节锚点 indie-developer-agent-2', () => {
    const post = findPost('indie-developer-agent');
    assert.equal(post?.sections[0]?.id, 'indie-developer-agent-2');
  });

  test('四篇文章都带发布日期，且 sortedPosts 按发布日期降序排列', () => {
    assert.deepEqual(
      sortedPosts.map((post) => [post.slug, post.publishedAt]),
      [
        ['my-tech-stack', '2026-11-30'],
        ['indie-developer-agent', '2026-11-25'],
        ['programming-languages', '2026-06-25'],
        ['k8s-declarative-programming', '2024-01-06'],
      ],
    );
    assert.equal(latestPostDate(posts), '2026-11-30');
  });

  test('每篇文章都带 featured 布尔值', () => {
    for (const post of posts) {
      assert.equal(typeof post.featured, 'boolean', post.slug);
    }
  });

  test('featuredPosts 只含 featured 为 true 的文章', () => {
    assert.equal(
      featuredPosts.every((post) => post.featured),
      true,
    );
  });

  test('postNeighbors 按发布日期降序给出上下篇', () => {
    const mid = postNeighbors('indie-developer-agent');
    assert.equal(mid.prev?.slug, 'my-tech-stack');
    assert.equal(mid.next?.slug, 'programming-languages');
  });

  test('目录把 h3 小节放在所属 h2 的 children 里', () => {
    const toc = tableOfContents({
      sections: [
        {
          id: 'a',
          heading: '甲',
          markdown: '',
          subsections: [{ id: 'a-1', heading: '甲一', markdown: '' }],
        },
        { id: 'b', heading: '乙', markdown: '' },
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
