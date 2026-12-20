import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { businessCatalog, businessItemById } from './business.ts';

describe('业务清单', () => {
  test('invest-path-sim 的 url 是 https://invest.song-zh.com', () => {
    assert.equal(
      businessItemById('invest-path-sim')?.url,
      'https://invest.song-zh.com',
    );
  });

  test('每项业务都有非空 tags', () => {
    assert.equal(businessCatalog.length >= 1, true);
    for (const item of businessCatalog) {
      assert.equal(item.tags.length >= 1, true, item.id);
    }
  });
});
