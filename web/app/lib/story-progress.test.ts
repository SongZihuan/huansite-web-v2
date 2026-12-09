import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import {
  addDiscovered,
  hasSeenGestureHint,
  parseControlMode,
  parseDiscovered,
  serializeDiscovered,
} from './story-progress.ts';

const known = ['letter', 'business:a', 'coffee'];

describe('已发现记录', () => {
  test('解析结果只含清单里的 id，按清单顺序', () => {
    assert.deepEqual(parseDiscovered('["coffee","gone","letter"]', known), [
      'letter',
      'coffee',
    ]);
  });

  test('坏数据解析为空数组', () => {
    assert.deepEqual(parseDiscovered('{bad', known), []);
    assert.deepEqual(parseDiscovered('{"a":1}', known), []);
    assert.deepEqual(parseDiscovered(null, known), []);
  });

  test('重复发现时返回同一个数组', () => {
    const current = ['letter'];
    assert.equal(addDiscovered(current, 'letter', known), current);
  });

  test('新发现后数量加一', () => {
    assert.equal(addDiscovered(['letter'], 'coffee', known).length, 2);
  });

  test('序列化后能解析回同样的集合', () => {
    const ids = ['letter', 'coffee'];
    assert.deepEqual(parseDiscovered(serializeDiscovered(ids), known), ids);
  });
});

describe('操控模式偏好', () => {
  test('free 与 fixed 原样返回，其他值为 null', () => {
    assert.equal(parseControlMode('free'), 'free');
    assert.equal(parseControlMode('fixed'), 'fixed');
    assert.equal(parseControlMode('walk'), null);
    assert.equal(parseControlMode(null), null);
  });
});

describe('首次手势提示记录', () => {
  test('仅存储值为 "1" 时视为已展示，其余视为未展示', () => {
    assert.equal(hasSeenGestureHint('1'), true);
    assert.equal(hasSeenGestureHint(null), false);
    assert.equal(hasSeenGestureHint('0'), false);
  });
});
