import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import {
  formatChineseDate,
  formatCopyrightYears,
  formatShanghaiIsoDate,
  resolveBuildDate,
} from './date.ts';

describe('日期与构建日期计算（Asia/Shanghai）', () => {
  test('UTC 16:00:00 在 Asia/Shanghai 跨到次日，15:59:59 留在当日', () => {
    assert.equal(formatShanghaiIsoDate('2026-11-29T16:00:00Z'), '2026-11-30');
    assert.equal(formatShanghaiIsoDate('2026-11-29T15:59:59Z'), '2026-11-29');
    assert.equal(formatShanghaiIsoDate('2026-11-29T19:27:27Z'), '2026-11-30');
  });

  test('纯日期 YYYY-MM-DD 原样保留，非法日期返回 null', () => {
    assert.equal(formatShanghaiIsoDate('2024-01-06'), '2024-01-06');
    assert.equal(formatShanghaiIsoDate('2026-02-30'), null);
    assert.equal(formatShanghaiIsoDate('not-a-date'), null);
    assert.equal(formatShanghaiIsoDate(null), null);
  });

  test('中文日期按 YYYY 年 M 月 D 日 输出且月日不补零', () => {
    assert.equal(formatChineseDate('2026-12-08'), '2026 年 12 月 8 日');
    assert.equal(formatChineseDate('2024-01-06'), '2024 年 1 月 6 日');
    assert.equal(
      formatChineseDate('2026-11-29T19:27:27Z'),
      '2026 年 11 月 30 日',
    );
  });

  test('页脚版权年份按构建年份生成区间', () => {
    assert.equal(formatCopyrightYears('2026-12-08'), '2025 - 2026');
    assert.equal(formatCopyrightYears('2028-01-01'), '2025 - 2028');
    assert.equal(formatCopyrightYears('2025-05-01'), '2025');
  });

  test('resolveBuildDate 优先使用注入的合法构建日期，否则按 Asia/Shanghai 计算当前日期', () => {
    assert.equal(
      resolveBuildDate('2026-12-08', new Date('2026-01-01T00:00:00Z')),
      '2026-12-08',
    );
    assert.equal(
      resolveBuildDate(undefined, new Date('2026-12-07T16:30:00Z')),
      '2026-12-08',
    );
  });
});
