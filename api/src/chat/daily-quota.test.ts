import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import {
  parseDailyLimit,
  type QuotaDatabase,
  takeDailyQuota,
  utcDay,
} from './daily-quota.ts';
import { createFakeD1 } from './fake-d1.test.ts';
import { DEFAULT_DAILY_LIMIT } from './limits.ts';

const noon = new Date('2026-12-10T12:00:00Z');

describe('每日全局上限', () => {
  test('默认上限是 1500', () => {
    assert.equal(DEFAULT_DAILY_LIMIT, 1500);
  });

  test('前 limit 次放行，第 limit+1 次是 exceeded', async () => {
    const db = createFakeD1();
    const results: string[] = [];
    for (let index = 0; index < 4; index += 1) {
      results.push(await takeDailyQuota(db, 3, noon));
    }
    assert.deepEqual(results, ['allowed', 'allowed', 'allowed', 'exceeded']);
  });

  test('超限后继续请求，当天计数停在 limit', async () => {
    const db = createFakeD1();
    for (let index = 0; index < 10; index += 1)
      await takeDailyQuota(db, 3, noon);
    assert.equal(db.countOn('2026-12-10'), 3);
  });

  test('并发请求也不会多放行', async () => {
    const db = createFakeD1();
    const results = await Promise.all(
      Array.from({ length: 20 }, () => takeDailyQuota(db, 5, noon)),
    );
    assert.equal(results.filter((item) => item === 'allowed').length, 5);
  });

  test('UTC 日期变了就重新计数', async () => {
    const db = createFakeD1();
    await takeDailyQuota(db, 1, new Date('2026-12-10T23:59:59Z'));
    const sameDay = await takeDailyQuota(
      db,
      1,
      new Date('2026-12-10T23:59:59Z'),
    );
    const nextDay = await takeDailyQuota(
      db,
      1,
      new Date('2026-12-11T00:00:00Z'),
    );
    assert.deepEqual([sameDay, nextDay], ['exceeded', 'allowed']);
  });

  test('utcDay 按 UTC 取日期，不受本地时区影响', () => {
    assert.equal(utcDay(new Date('2026-12-10T16:30:00Z')), '2026-12-10');
    assert.equal(utcDay(new Date('2026-12-10T16:30:00-08:00')), '2026-12-11');
  });

  test('没有 D1 绑定时是 allowed', async () => {
    assert.equal(await takeDailyQuota(undefined, 1, noon), 'allowed');
  });

  test('D1 抛错时是 error，不放行', async () => {
    const broken: QuotaDatabase = {
      prepare() {
        throw new Error('D1 down');
      },
    };
    assert.equal(await takeDailyQuota(broken, 10, noon), 'error');
  });

  test('parseDailyLimit 取正整数，其余用默认值', () => {
    assert.equal(parseDailyLimit('2000'), 2000);
    assert.equal(parseDailyLimit(' 50 '), 50);
    for (const bad of [undefined, '', '0', '-5', '1.5', 'abc', '1e3']) {
      assert.equal(parseDailyLimit(bad), DEFAULT_DAILY_LIMIT, String(bad));
    }
  });
});
