import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import data from '#social' with { type: 'json' };
import { parseXFollowers, xFollowers } from './social.ts';

describe('X 粉丝数', () => {
  test('followers 与 social.json 一致', () => {
    assert.equal(xFollowers?.followers, data.x.followers);
  });

  test('handle 与 social.json 一致', () => {
    assert.equal(xFollowers?.handle, data.x.handle);
  });

  test('asOf 与 social.json 一致', () => {
    assert.equal(xFollowers?.asOf, data.x.asOf);
  });

  test('followers 不是整数时返回 null', () => {
    assert.equal(
      parseXFollowers({
        x: { handle: 'songzihuan0630', followers: '95', asOf: '2026-12-07' },
      }),
      null,
    );
  });

  test('followers 为负数时返回 null', () => {
    assert.equal(
      parseXFollowers({
        x: { handle: 'songzihuan0630', followers: -1, asOf: '2026-12-07' },
      }),
      null,
    );
  });

  test('asOf 不是 YYYY-MM-DD 时返回 null', () => {
    assert.equal(
      parseXFollowers({
        x: { handle: 'songzihuan0630', followers: 10, asOf: '2026/12/07' },
      }),
      null,
    );
  });
});
