import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import data from '#x-stats' with { type: 'json' };
import { parseXFollowers, xFollowers } from './social.ts';

describe('X 粉丝数', () => {
  test('followers 与同步后的 x.json 一致', () => {
    assert.equal(xFollowers?.followers, data.followers);
  });

  test('handle 与同步后的 x.json 一致', () => {
    assert.equal(xFollowers?.handle, data.handle);
  });

  test('asOf 与同步后的 x.json 一致', () => {
    assert.equal(xFollowers?.asOf, data.asOf);
  });

  test('followers 不是整数时返回 null', () => {
    assert.equal(
      parseXFollowers({
        handle: 'example_author',
        followers: '12',
        asOf: '2026-12-01',
      }),
      null,
    );
  });

  test('followers 为负数时返回 null', () => {
    assert.equal(
      parseXFollowers({
        handle: 'example_author',
        followers: -1,
        asOf: '2026-12-01',
      }),
      null,
    );
  });

  test('asOf 不是 YYYY-MM-DD 时返回 null', () => {
    assert.equal(
      parseXFollowers({
        handle: 'example_author',
        followers: 10,
        asOf: '2026/12/01',
      }),
      null,
    );
  });
});
