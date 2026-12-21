import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import deskConfig from '#office-desks' with { type: 'json' };
import { businessCatalog } from './business.ts';
import {
  businessAnchorId,
  businessById,
  businessBySlotId,
  businesses,
  businessForInteractId,
  businessTagAnchorId,
  businessTagSummaries,
  featuredBusinesses,
  officeBusinesses,
  selectFeaturedBusinesses,
} from './businesses.ts';
import { withReferralParams } from './referral-url.ts';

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

  test('每项业务的 href 带导流参数', () => {
    for (const item of businesses) {
      assert.equal(item.href, withReferralParams(item.url), item.id);
    }
  });

  test('每项业务的 href 含 utm_source=song-zh', () => {
    for (const item of businesses) {
      assert.equal(item.href.includes('utm_source=song-zh'), true, item.id);
    }
  });

  test('每项业务的 href 含 utm_medium=referral', () => {
    for (const item of businesses) {
      assert.equal(item.href.includes('utm_medium=referral'), true, item.id);
    }
  });

  test('业务锚点 id 以 b- 加业务 id', () => {
    assert.equal(businessAnchorId('sample-notes'), 'b-sample-notes');
  });

  test('标签锚点 id 以 tag- 加标签名', () => {
    assert.equal(businessTagAnchorId('文档工具'), 'tag-文档工具');
  });

  test('businessTagSummaries 按首次出现顺序汇总标签与数量', () => {
    assert.deepEqual(
      businessTagSummaries(businesses).map((item) => item.tag),
      [...new Set(businesses.flatMap((item) => [...item.tags]))],
    );
  });

  test('businessTagSummaries 的 count 等于带该标签的业务数', () => {
    for (const summary of businessTagSummaries(businesses)) {
      assert.equal(
        summary.count,
        businesses.filter((item) => item.tags.includes(summary.tag)).length,
        summary.tag,
      );
    }
  });

  test('businessTagSummaries 的 firstId 是该标签下第一项业务', () => {
    for (const summary of businessTagSummaries(businesses)) {
      assert.equal(
        summary.firstId,
        businesses.find((item) => item.tags.includes(summary.tag))?.id,
        summary.tag,
      );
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

  test('每项业务都带非空 status', () => {
    for (const item of businesses) {
      assert.equal(item.status.length > 0, true, item.id);
    }
  });

  test('每项业务都带非空 tags', () => {
    for (const item of businesses) {
      assert.equal(item.tags.length >= 1, true, item.id);
    }
  });

  test('每项业务都带 featured 布尔值', () => {
    for (const item of businesses) {
      assert.equal(typeof item.featured, 'boolean', item.id);
    }
  });

  test('业务 status 与同步后的 business.json 一致', () => {
    for (const item of businessCatalog) {
      assert.equal(businessById(item.id)?.status, item.status);
    }
  });

  test('业务 tags 与同步后的 business.json 一致', () => {
    for (const item of businessCatalog) {
      assert.deepEqual(businessById(item.id)?.tags, item.tags);
    }
  });

  test('未写 featured 的业务 featured 是 false', () => {
    for (const item of businessCatalog) {
      if (item.featured === true) continue;
      assert.equal(businessById(item.id)?.featured, false, item.id);
    }
  });

  test('有精选条目时 selectFeaturedBusinesses 只返回 featured 为 true 的业务', () => {
    const items = [
      { ...(businesses[0] as (typeof businesses)[number]), featured: true },
      {
        ...(businesses[0] as (typeof businesses)[number]),
        id: 'plain-biz',
        featured: false,
      },
    ];
    assert.deepEqual(
      selectFeaturedBusinesses(items).map((item) => item.id),
      [items[0]?.id],
    );
  });

  test('没有任何 featured 为 true 时 selectFeaturedBusinesses 回退为全部业务', () => {
    const items = businesses.map((item) => ({ ...item, featured: false }));
    assert.deepEqual(selectFeaturedBusinesses(items), items);
  });

  test('featuredBusinesses 与 selectFeaturedBusinesses(businesses) 一致', () => {
    assert.deepEqual(featuredBusinesses, selectFeaturedBusinesses(businesses));
  });

  test('办公室入座列表非空', () => {
    assert.equal(officeBusinesses.length >= 1, true);
  });

  test('工位配置使用 desk-n 槽位编号', () => {
    assert.equal(deskConfig.desks.length >= 1, true);
    for (const desk of deskConfig.desks) {
      assert.equal(/^desk-\d+$/.test(desk.id), true, desk.id);
    }
  });

  test('槽位映射指向的业务若在清单中则带上对应工位坐标', () => {
    const mapping = deskConfig.slotToBusiness as Record<string, string>;
    for (const desk of deskConfig.desks) {
      const businessId = mapping[desk.id];
      assert.equal(typeof businessId, 'string', desk.id);
      const found = businessById(businessId);
      if (!found) continue;
      assert.equal(found.slotId, desk.id);
      assert.equal(found.desk?.x, desk.x);
      assert.equal(found.desk?.z, desk.z);
      assert.equal(found.desk?.rotationY, desk.rotationY);
      assert.equal(found.desk?.color, desk.color);
      assert.equal(businessBySlotId(desk.id)?.id, found.id);
      assert.equal(businessForInteractId(desk.id)?.id, found.id);
      assert.equal(businessForInteractId(found.id)?.slotId, desk.id);
    }
  });
});
