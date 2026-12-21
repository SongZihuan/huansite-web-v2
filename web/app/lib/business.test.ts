import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import generated from '#business' with { type: 'json' };
import { businessCatalog, businessItemById } from './business.ts';

describe('业务清单', () => {
  test('第一项业务的 url 与同步后的 business.json 一致', () => {
    const first = generated.businesses[0];
    assert.ok(first);
    assert.equal(businessItemById(first.id)?.url, first.url);
  });

  test('每项业务都有非空 tags', () => {
    assert.equal(businessCatalog.length >= 1, true);
    for (const item of businessCatalog) {
      assert.equal(item.tags.length >= 1, true, item.id);
    }
  });

  test('每项业务的 featured 缺省或为布尔值', () => {
    for (const item of businessCatalog) {
      assert.equal(
        item.featured == null || typeof item.featured === 'boolean',
        true,
        item.id,
      );
    }
  });
});
