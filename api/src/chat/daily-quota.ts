import { DEFAULT_DAILY_LIMIT } from './limits.ts';

/** D1 绑定里用到的部分。 */
export type QuotaDatabase = {
  prepare(query: string): {
    bind(...values: unknown[]): { first<T>(): Promise<T | null> };
  };
};

export type QuotaResult = 'allowed' | 'exceeded' | 'error';

/**
 * 原子地给当天加一次。count 已经达到上限时 WHERE 不成立，不更新也不返回行，
 * 所以计数不会超过上限，并发请求也不会多放行。
 */
const TAKE_SQL = `INSERT INTO chat_daily_quota (day, count) VALUES (?1, 1)
ON CONFLICT (day) DO UPDATE SET count = chat_daily_quota.count + 1
WHERE chat_daily_quota.count < ?2
RETURNING count`;

/** UTC 日期，形如 2026-12-10。 */
export function utcDay(now: Date): string {
  return now.toISOString().slice(0, 10);
}

/** 取 CHAT_DAILY_LIMIT。不是正整数时用默认值。 */
export function parseDailyLimit(value: string | undefined): number {
  const text = value?.trim();
  if (!text || !/^\d+$/.test(text)) return DEFAULT_DAILY_LIMIT;
  const limit = Number(text);
  return Number.isSafeInteger(limit) && limit > 0 ? limit : DEFAULT_DAILY_LIMIT;
}

/**
 * 占用今天的一个名额。没有 D1 绑定（本地 node 入口、测试、PR 预览）时放行。
 * D1 出错时返回 error，由调用方拒绝请求：这是花费的硬顶，不能在出错时放开。
 */
export async function takeDailyQuota(
  db: QuotaDatabase | undefined,
  limit: number,
  now: Date = new Date(),
): Promise<QuotaResult> {
  if (!db) return 'allowed';
  try {
    const row = await db
      .prepare(TAKE_SQL)
      .bind(utcDay(now), limit)
      .first<{ count: number }>();
    return row ? 'allowed' : 'exceeded';
  } catch {
    return 'error';
  }
}
