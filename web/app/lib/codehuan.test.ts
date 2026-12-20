import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { codehuan } from './codehuan.ts';

describe('代码小桓品牌资料', () => {
  test('name 是 代码小桓', () => {
    assert.equal(codehuan.name, '代码小桓');
  });

  test('receptionist.name 是 小码', () => {
    assert.equal(codehuan.receptionist.name, '小码');
  });
});
