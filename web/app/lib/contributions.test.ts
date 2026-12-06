import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { contributionWeeks, heatLevel } from './contributions.ts';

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
});
