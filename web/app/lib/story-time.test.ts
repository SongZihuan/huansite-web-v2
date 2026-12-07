import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import {
  classifyTimeOfDay,
  computeOfficeLighting,
  normalizeHours,
} from './story-time.ts';

describe('办公室当地天色计算', () => {
  test('时间归一能处理负数与大于 24 小时的输入', () => {
    assert.equal(normalizeHours(25.5), 1.5);
    assert.equal(normalizeHours(-2), 22);
    assert.equal(normalizeHours(Number.NaN), 12);
  });

  test('按小时正确区分黎明、白天、黄昏和夜晚', () => {
    assert.equal(classifyTimeOfDay(6), 'dawn');
    assert.equal(classifyTimeOfDay(12), 'day');
    assert.equal(classifyTimeOfDay(18), 'dusk');
    assert.equal(classifyTimeOfDay(22.5), 'night');
    assert.equal(classifyTimeOfDay(3), 'night');
  });

  test('白天高日光、无星光、室内灯较柔；夜晚亮窗灯、有星光且室内灯亮起', () => {
    const day = computeOfficeLighting(13);
    const night = computeOfficeLighting(22);
    assert.equal(day.phase, 'day');
    assert.equal(day.starOpacity, 0);
    assert.equal(day.windowGlow, 0);
    assert.equal(day.sunIntensity > night.sunIntensity, true);

    assert.equal(night.phase, 'night');
    assert.equal(night.starOpacity > 0.7, true);
    assert.equal(night.windowGlow > 0.8, true);
    assert.equal(night.interiorLampIntensity > day.interiorLampIntensity, true);
  });

  test('黄昏在白天与夜晚之间平滑过渡且输出合法十六进制色值', () => {
    const dusk = computeOfficeLighting(18.2);
    assert.equal(dusk.phase, 'dusk');
    for (const hex of [
      dusk.skyTop,
      dusk.skyMid,
      dusk.skyBottom,
      dusk.fogColor,
      dusk.sunColor,
    ]) {
      assert.equal(/^#[0-9a-f]{6}$/.test(hex), true, hex);
    }
    assert.equal(dusk.windowGlow > 0.3 && dusk.windowGlow < 0.8, true);
  });
});
