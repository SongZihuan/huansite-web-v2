import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, test } from 'node:test';

const raw = readFileSync(new URL('../wrangler.jsonc', import.meta.url), 'utf8');
const config = JSON.parse(stripJsonComments(raw)) as {
  name?: string;
  main?: string;
  no_bundle?: boolean;
  workers_dev?: boolean;
  preview_urls?: boolean;
  triggers?: { crons?: unknown };
  routes?: { pattern?: string; custom_domain?: boolean }[];
  services?: unknown;
  d1_databases?: D1[];
  build?: { command?: string };
  assets?: {
    directory?: string;
    html_handling?: string;
    not_found_handling?: string;
    run_worker_first?: string[];
  };
  previews?: { ratelimits?: RateLimit[] } & Record<string, unknown>;
  ratelimits?: RateLimit[];
  kv_namespaces?: unknown;
  vars?: Record<string, unknown>;
};

type D1 = {
  binding?: string;
  database_name?: string;
  database_id?: string;
  migrations_dir?: string;
};

type RateLimit = {
  name?: string;
  namespace_id?: string;
  simple?: { limit?: number; period?: number };
};

function stripJsonComments(source: string): string {
  return source.replaceAll(/^\s*\/\/.*$/gm, '');
}

describe('wrangler.jsonc', () => {
  test('Worker 名是 huansite-web-v2，静态资源走 404-page', () => {
    assert.equal(config.name, 'huansite-web-v2');
    assert.equal(config.workers_dev, false);
    assert.equal(config.preview_urls, true);
    assert.deepEqual(config.triggers?.crons, []);
    assert.equal(config.assets?.html_handling, 'drop-trailing-slash');
    assert.equal(config.assets?.not_found_handling, '404-page');
    assert.equal(config.assets?.directory, './web/build/client');
    assert.equal(config.main, './api/dist/index.js');
    assert.equal(config.no_bundle, true);
    assert.equal(config.build?.command, 'pnpm run build');
  });

  test('run_worker_first 只有 /api/* 和 /hz/*', () => {
    assert.deepEqual(config.assets?.run_worker_first, ['/api/*', '/hz/*']);
  });

  test('routes 绑定 song-zh.com 与 www.song-zh.com 自定义域名，不绑定服务或 KV', () => {
    assert.deepEqual(config.routes, [
      { pattern: 'song-zh.com', custom_domain: true },
      { pattern: 'www.song-zh.com', custom_domain: true },
    ]);
    assert.equal(config.services, undefined);
    assert.equal(config.kv_namespaces, undefined);
    assert.equal(raw.toLowerCase().includes('turnstile'), false);
  });

  test('顶层只绑一个 D1：DB_CHAT，迁移目录是 deploy/migrations/production', () => {
    assert.deepEqual(
      config.d1_databases?.map((item) => item.binding),
      ['DB_CHAT'],
    );
    assert.equal(
      config.d1_databases?.[0]?.database_name,
      'huansite-web-v2-chat-quota',
    );
    assert.equal(
      config.d1_databases?.[0]?.migrations_dir,
      'deploy/migrations/production',
    );
  });

  test('迁移目录里有 0001_chat_daily_quota.sql', () => {
    for (const dir of ['production', 'test']) {
      const url = new URL(
        `../deploy/migrations/${dir}/0001_chat_daily_quota.sql`,
        import.meta.url,
      );
      assert.equal(
        readFileSync(url, 'utf8').includes('chat_daily_quota'),
        true,
        dir,
      );
    }
  });

  test('CHAT_DAILY_LIMIT 是正整数字符串，默认 1500', () => {
    assert.equal(config.vars?.CHAT_DAILY_LIMIT, '1500');
  });

  test('previews 只额外声明 ratelimits，不另绑数据库或服务', () => {
    assert.deepEqual(Object.keys(config.previews ?? {}), ['ratelimits']);
  });

  test('顶层和 previews 都有 RL_CHAT 限流绑定，period 是 60', () => {
    const top = config.ratelimits?.find((item) => item.name === 'RL_CHAT');
    const preview = config.previews?.ratelimits?.find(
      (item) => item.name === 'RL_CHAT',
    );
    assert.equal(top?.simple?.period, 60);
    assert.equal(preview?.simple?.period, 60);
  });

  test('限流 namespace_id 从 24001 起且互不重复', () => {
    const ids = [
      ...(config.ratelimits ?? []),
      ...(config.previews?.ratelimits ?? []),
    ].map((item) => Number(item.namespace_id));
    assert.equal(new Set(ids).size, ids.length);
    assert.equal(
      ids.every((id) => id >= 24001 && id < 25000),
      true,
    );
  });

  test('不用 KV，配置里没有 DEEPSEEK_API_KEY 的值', () => {
    assert.equal(config.kv_namespaces, undefined);
    assert.equal(config.vars?.DEEPSEEK_API_KEY, undefined);
    assert.equal(raw.includes('kv_namespaces'), false);
  });
});
