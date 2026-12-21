import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import {
  activeWritingCategory,
  filterPostsByCategory,
  postCategorySummaries,
  writingCategoryPath,
} from './post-model.ts';

const posts = [
  { slug: 'a', title: 'A', description: '', category: '编程与开发' },
  { slug: 'b', title: 'B', description: '', category: '网络与运维' },
  { slug: 'c', title: 'C', description: '' },
  { slug: 'd', title: 'D', description: '', category: '编程与开发' },
];

describe('文章分类目录', () => {
  test('按首次出现顺序统计分类与篇数，无分类文章计入未分类', () => {
    assert.deepEqual(postCategorySummaries(posts), [
      { category: '编程与开发', count: 2 },
      { category: '网络与运维', count: 1 },
      { category: '未分类', count: 1 },
    ]);
  });

  test('所有文章都没有分类时返回空数组', () => {
    assert.deepEqual(
      postCategorySummaries([{ slug: 'x', title: 'X', description: '' }]),
      [],
    );
  });

  test('按分类筛选并保持原顺序，未分类可单独筛选', () => {
    assert.deepEqual(
      filterPostsByCategory(posts, '编程与开发').map((post) => post.slug),
      ['a', 'd'],
    );
    assert.deepEqual(
      filterPostsByCategory(posts, '未分类').map((post) => post.slug),
      ['c'],
    );
  });

  test('分类为空或不存在时返回全部', () => {
    assert.equal(filterPostsByCategory(posts, null).length, 4);
    assert.equal(filterPostsByCategory(posts, '不存在').length, 4);
  });

  test('分类链接对中文分类做 URL 编码', () => {
    assert.equal(writingCategoryPath(null), '/writing');
    assert.equal(
      writingCategoryPath('编程与开发'),
      `/writing?category=${encodeURIComponent('编程与开发')}`,
    );
  });
});

describe('文章分类当前选中项', () => {
  const categories = [
    { category: '编程与开发', count: 2 },
    { category: '网络与运维', count: 1 },
  ];

  test('挂载前忽略查询参数，保持全部', () => {
    assert.equal(activeWritingCategory('编程与开发', categories, false), null);
  });

  test('挂载后按查询参数选中已有分类', () => {
    assert.equal(
      activeWritingCategory('编程与开发', categories, true),
      '编程与开发',
    );
  });

  test('挂载后查询参数为空或不存在的分类时显示全部', () => {
    assert.equal(activeWritingCategory(null, categories, true), null);
    assert.equal(activeWritingCategory('不存在', categories, true), null);
  });
});
