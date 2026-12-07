import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import data from '#social' with { type: 'json' };
import { parseXFollowers, xFollowers } from './social.ts';

describe('X 粉丝数', () => {
  test('followers 与 social.json 一致', () => {
    assert.equal(xFollowers?.followers, data.x.followers);
    assert.equal(xFollowers?.handle, data.x.handle);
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

  test('followers 为负数或日期格式非法时返回 null', () => {
    assert.equal(
      parseXFollowers({
        x: { handle: 'songzihuan0630', followers: -1, asOf: '2026-12-07' },
      }),
      null,
    );
    assert.equal(
      parseXFollowers({
        x: { handle: 'songzihuan0630', followers: 10, asOf: '2026/12/07' },
      }),
      null,
    );
  });
});
