import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { describe, test } from 'node:test';
import type { QuotaDatabase } from './daily-quota.ts';

const MIGRATION = new URL(
  '../../../deploy/migrations/test/0001_chat_daily_quota.sql',
  import.meta.url,
);

export type FakeD1 = QuotaDatabase & {
  /** 读某天的计数，没有这一行时是 undefined。 */
  countOn(day: string): number | undefined;
};

/** 用 node:sqlite 内存库按 D1 的 prepare/bind/first 形状包一层，并执行真实的迁移文件。 */
export function createFakeD1(): FakeD1 {
  const sqlite = new DatabaseSync(':memory:');
  sqlite.exec(readFileSync(MIGRATION, 'utf8'));
  return {
    prepare(query) {
      const statement = sqlite.prepare(query);
      return {
        bind(...values) {
          return {
            async first<T>() {
              return (statement.get(...(values as never[])) as T) ?? null;
            },
          };
        },
      };
    },
    countOn(day) {
      const row = sqlite
        .prepare('SELECT count FROM chat_daily_quota WHERE day = ?')
        .get(day) as { count: number } | undefined;
      return row?.count;
    },
  };
}

describe('测试用 D1 替身', () => {
  test('执行迁移后 chat_daily_quota 表存在且是空的', () => {
    assert.equal(createFakeD1().countOn('2026-12-10'), undefined);
  });

  test('生产和测试两份迁移文件内容一致', () => {
    const production = new URL(
      '../../../deploy/migrations/production/0001_chat_daily_quota.sql',
      import.meta.url,
    );
    assert.equal(
      readFileSync(production, 'utf8'),
      readFileSync(MIGRATION, 'utf8'),
    );
  });
});
