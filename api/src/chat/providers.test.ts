import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import type { UpstreamFetch } from './provider.ts';
import { selectProvider } from './providers.ts';

const fetch: UpstreamFetch = async () => new Response('');

describe('selectProvider', () => {
  test('缺省选 deepseek', () => {
    assert.equal(
      selectProvider({ DEEPSEEK_API_KEY: 'k' }, fetch)?.id,
      'deepseek',
    );
  });

  test('CHAT_PROVIDER 写 deepseek 时选 deepseek', () => {
    const env = { CHAT_PROVIDER: ' deepseek ', DEEPSEEK_API_KEY: 'k' };
    assert.equal(selectProvider(env, fetch)?.id, 'deepseek');
  });

  test('没有 DEEPSEEK_API_KEY 时是 undefined', () => {
    assert.equal(selectProvider({}, fetch), undefined);
    assert.equal(selectProvider({ DEEPSEEK_API_KEY: '  ' }, fetch), undefined);
  });

  test('没有环境时是 undefined', () => {
    assert.equal(selectProvider(undefined, fetch), undefined);
  });

  test('未知的 CHAT_PROVIDER 是 undefined，包括 Object 原型上的名字', () => {
    for (const id of ['xai', 'toString', '__proto__']) {
      const env = { CHAT_PROVIDER: id, DEEPSEEK_API_KEY: 'k' };
      assert.equal(selectProvider(env, fetch), undefined, id);
    }
  });
});
