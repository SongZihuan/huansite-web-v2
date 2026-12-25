import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import {
  featuredPosts,
  findPost,
  HOME_LATEST_POSTS_LIMIT,
  latestPostDate,
  type PostSummary,
  postNeighbors,
  postPath,
  posts,
  selectHomeLatestPosts,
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

  test('第一篇文章的地址是 /writing/<slug>', () => {
    const post = posts[0];
    assert.ok(post);
    assert.equal(findPost(post.slug), post);
    assert.equal(postPath(post), `/writing/${post.slug}`);
  });

  test('有导语的文章目录不包含「开头」', () => {
    for (const post of posts) {
      if (!post.lead) continue;
      assert.equal(
        tableOfContents(post).some((entry) => entry.heading === '开头'),
        false,
        post.slug,
      );
    }
  });

  test('每篇文章至少有一个分节，且分节含 markdown', () => {
    assert.equal(posts.length >= 1, true);
    for (const post of posts) {
      assert.equal(post.sections.length >= 1, true, post.slug);
      assert.equal(typeof post.sections[0]?.markdown, 'string', post.slug);
    }
  });

  test('sortedPosts 按发布日期降序排列', () => {
    const dates = sortedPosts.map((post) => post.publishedAt ?? '');
    assert.deepEqual(dates, [...dates].sort().reverse());
    const latest = latestPostDate(posts);
    assert.equal(latest === null || /^\d{4}-\d{2}-\d{2}$/.test(latest), true);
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
    const current = sortedPosts[0];
    assert.ok(current);
    const neighbors = postNeighbors(current.slug);
    assert.equal(neighbors.prev, null);
    assert.equal(neighbors.next?.slug ?? null, sortedPosts[1]?.slug ?? null);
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

  test('HOME_LATEST_POSTS_LIMIT 是 3', () => {
    assert.equal(HOME_LATEST_POSTS_LIMIT, 3);
  });

  test('selectHomeLatestPosts 在超过上限时按发布日期降序只保留最新 3 篇', () => {
    const items: PostSummary[] = [
      {
        slug: 'p-2024',
        title: '2024',
        description: 'd',
        publishedAt: '2024-01-01',
      },
      {
        slug: 'p-2026-b',
        title: '2026b',
        description: 'd',
        publishedAt: '2026-06-01',
      },
      {
        slug: 'p-2023',
        title: '2023',
        description: 'd',
        publishedAt: '2023-05-01',
      },
      {
        slug: 'p-2026-a',
        title: '2026a',
        description: 'd',
        publishedAt: '2026-11-01',
      },
      {
        slug: 'p-2025',
        title: '2025',
        description: 'd',
        publishedAt: '2025-03-01',
      },
    ];
    assert.deepEqual(
      selectHomeLatestPosts(items).map((item) => item.slug),
      ['p-2026-a', 'p-2026-b', 'p-2025'],
    );
  });

  test('selectHomeLatestPosts 在文章少于上限时保留全部篇数', () => {
    const items: PostSummary[] = [
      { slug: 'p-1', title: '1', description: 'd', publishedAt: '2026-01-01' },
      { slug: 'p-2', title: '2', description: 'd', publishedAt: '2026-02-01' },
    ];
    assert.deepEqual(
      selectHomeLatestPosts(items).map((item) => item.slug),
      ['p-2', 'p-1'],
    );
  });
});
