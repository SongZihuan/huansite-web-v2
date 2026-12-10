import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import {
  createDeepSeekProvider,
  DEEPSEEK_MODEL,
  DEEPSEEK_URL,
  deepseekFailure,
} from './deepseek.ts';
import type { ProviderRequest, UpstreamFetch } from './provider.ts';

const request: ProviderRequest = {
  system: '系统提示',
  history: [{ role: 'user', content: '你好' }],
  maxOutputTokens: 321,
  signal: new AbortController().signal,
};

describe('DeepSeek 提供商', () => {
  test('请求发往 DEEPSEEK_URL，带 Bearer key 和固定的模型参数', async () => {
    let seen: { url: string; init: RequestInit } | undefined;
    const fetch: UpstreamFetch = async (url, init) => {
      seen = { url, init };
      return new Response('data: [DONE]\n\n');
    };
    await createDeepSeekProvider({ apiKey: 'k', fetch }).open(request);
    const body = JSON.parse(String(seen?.init.body));
    assert.equal(seen?.url, DEEPSEEK_URL);
    const headers = (seen?.init.headers ?? {}) as Record<string, string>;
    assert.equal(headers.authorization, 'Bearer k');
    assert.equal(body.model, DEEPSEEK_MODEL);
    assert.equal(body.max_tokens, 321);
    assert.deepEqual(body.thinking, { type: 'disabled' });
    assert.deepEqual(body.messages, [
      { role: 'system', content: '系统提示' },
      { role: 'user', content: '你好' },
    ]);
  });

  test('上游 2xx 时交出响应流', async () => {
    const fetch: UpstreamFetch = async () => new Response('data: [DONE]\n\n');
    const result = await createDeepSeekProvider({ apiKey: 'k', fetch }).open(
      request,
    );
    assert.equal(result.ok, true);
  });

  test('上游 402 时 error 是 unavailable', async () => {
    const fetch: UpstreamFetch = async () =>
      new Response('余额不足', { status: 402 });
    const result = await createDeepSeekProvider({ apiKey: 'k', fetch }).open(
      request,
    );
    assert.deepEqual(result, { ok: false, error: 'unavailable' });
  });

  test('状态码到失败类型：401/403 unavailable，408/504 upstream_timeout，其余 upstream_error', () => {
    assert.equal(deepseekFailure(401), 'unavailable');
    assert.equal(deepseekFailure(403), 'unavailable');
    assert.equal(deepseekFailure(408), 'upstream_timeout');
    assert.equal(deepseekFailure(504), 'upstream_timeout');
    assert.equal(deepseekFailure(500), 'upstream_error');
    assert.equal(deepseekFailure(429), 'upstream_error');
  });

  test('网络出错时 reject，交给调用方判断超时', async () => {
    const fetch: UpstreamFetch = async () => {
      throw new TypeError('network');
    };
    await assert.rejects(
      createDeepSeekProvider({ apiKey: 'k', fetch }).open(request),
    );
  });
});
