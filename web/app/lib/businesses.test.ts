import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { businessCatalog } from './business.ts';
import { businessById, businesses, officeBusinesses } from './businesses.ts';

describe('业务数据', () => {
  test('业务列表与同步后的 business.json 条目一致', () => {
    assert.equal(businesses.length, businessCatalog.length);
    for (const item of businessCatalog) {
      const found = businessById(item.id);
      assert.ok(found);
      assert.equal(found.name, item.name);
      assert.equal(found.url, item.url);
    }
  });

  test('每项业务都具备非空文案与合法 https 链接', () => {
    assert.equal(businesses.length >= 1, true);
    for (const item of businesses) {
      assert.equal(item.id.length > 0, true);
      assert.equal(item.name.length > 0, true);
      assert.equal(item.description.length > 0, true);
      assert.equal(item.url.startsWith('https://'), true);
      if (!item.desk) continue;
      assert.equal(Number.isFinite(item.desk.x), true);
      assert.equal(Number.isFinite(item.desk.z), true);
      assert.equal(Number.isFinite(item.desk.rotationY), true);
      assert.equal(/^#[0-9a-fA-F]{6}$/.test(item.desk.color), true);
    }
  });

  test('办公室入座列表非空', () => {
    assert.equal(officeBusinesses.length >= 1, true);
  });
});
