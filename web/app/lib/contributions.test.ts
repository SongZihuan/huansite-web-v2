import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import {
  contributionWeeks,
  heatLevel,
  maxCountInWeeks,
  recentContributionWeeks,
  weekRangeLabel,
} from './contributions.ts';

describe('贡献热力图', () => {
  test('周六之后的周日开启新的一周', () => {
    const weeks = contributionWeeks([
      { date: '2026-12-05', count: 1 },
      { date: '2026-12-06', count: 2 },
    ]);
    assert.equal(weeks.length, 2);
  });

  test('第一周从周六开始时前六格为空', () => {
    const [week] = contributionWeeks([{ date: '2026-12-05', count: 1 }]);
    assert.deepEqual(
      week?.slots.map((slot) => slot.day?.count ?? null),
      [null, null, null, null, null, null, 1],
    );
  });

  test('计数为 0 的色阶是 0', () => {
    assert.equal(heatLevel(0, 10), 0);
  });

  test('等于最大值的色阶是 4', () => {
    assert.equal(heatLevel(10, 10), 4);
  });

  test('大于 0 的最小计数色阶至少是 1', () => {
    assert.equal(heatLevel(1, 1000), 1);
  });

  test('recentContributionWeeks 只保留最近指定周数，从最早保留的周开始', () => {
    const weeks = recentContributionWeeks(
      [
        { date: '2026-11-22', count: 1 },
        { date: '2026-11-29', count: 2 },
        { date: '2026-12-06', count: 3 },
      ],
      2,
    );
    assert.deepEqual(
      weeks.map((week) => week.key),
      ['2026-11-29', '2026-12-06'],
    );
  });

  test('maxCountInWeeks 等于窗口内最大的单日计数', () => {
    const weeks = contributionWeeks([
      { date: '2026-10-31', count: 4 },
      { date: '2026-12-06', count: 12 },
    ]);
    assert.equal(maxCountInWeeks(weeks), 12);
  });

  test('weekRangeLabel 跨月时是起止 YYYY/MM', () => {
    const weeks = contributionWeeks([
      { date: '2026-10-31', count: 4 },
      { date: '2026-12-06', count: 12 },
    ]);
    assert.equal(weekRangeLabel(weeks), '2026/10 — 2026/12');
  });

  test('weekRangeLabel 同月时只返回单个 YYYY/MM', () => {
    const weeks = contributionWeeks([
      { date: '2026-12-01', count: 2 },
      { date: '2026-12-06', count: 5 },
    ]);
    assert.equal(weekRangeLabel(weeks), '2026/12');
  });
});
