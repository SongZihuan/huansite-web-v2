import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { featuredFirst } from './featured-order.ts';

describe('精选优先排序', () => {
  test('featured 条目排在前面，组内保持原顺序', () => {
    const items = [
      { id: 'a', featured: false },
      { id: 'b', featured: true },
      { id: 'c' },
      { id: 'd', featured: true },
      { id: 'e', featured: false },
    ];
    assert.deepEqual(
      featuredFirst(items).map((item) => item.id),
      ['b', 'd', 'a', 'c', 'e'],
    );
  });

  test('没有精选时顺序不变', () => {
    const items: { id: string; featured?: boolean }[] = [
      { id: 'a' },
      { id: 'b' },
    ];
    assert.deepEqual(featuredFirst(items), items);
  });
});
