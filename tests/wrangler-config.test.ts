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
  routes?: unknown;
  services?: unknown;
  d1_databases?: unknown;
  build?: { command?: string };
  assets?: {
    directory?: string;
    html_handling?: string;
    not_found_handling?: string;
    run_worker_first?: string[];
  };
  previews?: unknown;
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
    assert.deepEqual(config.previews, {});
    assert.equal(config.assets?.directory, './web/build/client');
    assert.equal(config.main, './api/dist/index.js');
    assert.equal(config.no_bundle, true);
    assert.equal(config.build?.command, 'pnpm run build');
  });

  test('run_worker_first 只有 /api/*', () => {
    assert.deepEqual(config.assets?.run_worker_first, ['/api/*']);
  });

  test('不绑定自定义域名、D1 或服务', () => {
    assert.equal(config.routes, undefined);
    assert.equal(config.services, undefined);
    assert.equal(config.d1_databases, undefined);
    assert.equal(raw.includes('custom_domain'), false);
    assert.equal(raw.includes('song-zh.com'), false);
    assert.equal(raw.toLowerCase().includes('turnstile'), false);
    assert.equal(raw.includes('d1_databases'), false);
  });
});
