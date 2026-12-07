import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { businessById, businesses, stepBusinessIndex } from './businesses.ts';

describe('业务数据', () => {
  test('包含 invest-path-sim 和 app-launch-kit 两个业务与完整字段', () => {
    const invest = businessById('invest-path-sim');
    const launch = businessById('app-launch-kit');
    assert.ok(invest);
    assert.ok(launch);
    assert.equal(invest.name, '投资路径模拟器');
    assert.equal(invest.url, 'https://invest.song-zh.com');
    assert.equal(launch.name, 'App 官网生成器');
    assert.equal(launch.url, 'https://applaunch.song-zh.com');
  });

  test('每项业务都具备非空文案、合法 https 链接与工位坐标', () => {
    assert.equal(businesses.length >= 2, true);
    for (const item of businesses) {
      assert.equal(item.id.length > 0, true);
      assert.equal(item.name.length > 0, true);
      assert.equal(item.description.length > 0, true);
      assert.equal(item.url.startsWith('https://'), true);
      assert.equal(Number.isFinite(item.station.x), true);
      assert.equal(Number.isFinite(item.station.z), true);
      assert.ok(item.desk);
      assert.equal(Number.isFinite(item.desk.x), true);
      assert.equal(Number.isFinite(item.desk.z), true);
      assert.equal(Number.isFinite(item.desk.rotationY), true);
      assert.equal(/^#[0-9a-fA-F]{6}$/.test(item.desk.color), true);
    }
  });

  test('切换索引在首尾循环', () => {
    assert.equal(stepBusinessIndex(0, -1, 2), 1);
    assert.equal(stepBusinessIndex(1, 1, 2), 0);
    assert.equal(stepBusinessIndex(0, 1, 2), 1);
  });
});
