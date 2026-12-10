import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { createApp } from '../app.ts';
import {
  MAX_PROXY_BODY_BYTES,
  POSTHOG_ASSET_HOST,
  POSTHOG_EVENT_HOST,
  resolvePosthogTarget,
} from './index.ts';

type Call = { url: string; init: RequestInit };

function setup(respond?: () => Response) {
  const calls: Call[] = [];
  const app = createApp({
    posthog: {
      fetch: async (url, init) => {
        calls.push({ url, init });
        return respond ? respond() : new Response('{"status":1}');
      },
    },
  });
  return { app, calls };
}

describe('/hz 转发', () => {
  test('POST /hz/e/ 转到事件主机并去掉 /hz 前缀、保留查询串', async () => {
    const { app, calls } = setup();
    const response = await app.request('/hz/e/?ip=0&ver=1', {
      method: 'POST',
      body: '{"event":"office_3d_ready"}',
    });
    assert.equal(response.status, 200);
    assert.equal(calls[0]?.url, `https://${POSTHOG_EVENT_HOST}/e/?ip=0&ver=1`);
  });

  test('POST /hz/flags/ 转到事件主机', async () => {
    const { app, calls } = setup();
    await app.request('/hz/flags/?v=2', { method: 'POST', body: '{}' });
    assert.equal(calls[0]?.url, `https://${POSTHOG_EVENT_HOST}/flags/?v=2`);
  });

  test('GET /hz/array/<token>/config 转到资源主机', async () => {
    const { app, calls } = setup();
    await app.request('/hz/array/phc_x/config');
    assert.equal(
      calls[0]?.url,
      `https://${POSTHOG_ASSET_HOST}/array/phc_x/config`,
    );
  });

  test('GET /hz/static/ 转到资源主机', async () => {
    const { app, calls } = setup();
    await app.request('/hz/static/surveys.js');
    assert.equal(
      calls[0]?.url,
      `https://${POSTHOG_ASSET_HOST}/static/surveys.js`,
    );
  });

  test('转发时删掉 cookie，并用 CF-Connecting-IP 设置 X-Forwarded-For', async () => {
    const { app, calls } = setup();
    await app.request('/hz/e/', {
      method: 'POST',
      body: '{}',
      headers: { cookie: 'a=1', 'cf-connecting-ip': '203.0.113.7' },
    });
    const headers = new Headers(calls[0]?.init.headers);
    assert.equal(headers.has('cookie'), false);
    assert.equal(headers.get('x-forwarded-for'), '203.0.113.7');
  });

  test('上游的 Set-Cookie 不会回给访客', async () => {
    const { app } = setup(
      () => new Response('ok', { headers: { 'set-cookie': 'ph=1' } }),
    );
    const response = await app.request('/hz/e/', {
      method: 'POST',
      body: '{}',
    });
    assert.equal(response.headers.has('set-cookie'), false);
  });

  test('上游状态码原样返回', async () => {
    const { app } = setup(() => new Response('bad', { status: 400 }));
    const response = await app.request('/hz/e/', {
      method: 'POST',
      body: '{}',
    });
    assert.equal(response.status, 400);
  });

  test('白名单之外的路径（/hz/s/ 录屏）返回 404 且不请求上游', async () => {
    const { app, calls } = setup();
    const response = await app.request('/hz/s/', {
      method: 'POST',
      body: '{}',
    });
    assert.equal(response.status, 404);
    assert.equal(calls.length, 0);
  });

  test('DELETE 返回 405 且不请求上游', async () => {
    const { app, calls } = setup();
    const response = await app.request('/hz/e/', { method: 'DELETE' });
    assert.equal(response.status, 405);
    assert.equal(calls.length, 0);
  });

  test('请求体超过上限返回 413 且不请求上游', async () => {
    const { app, calls } = setup();
    const response = await app.request('/hz/e/', {
      method: 'POST',
      body: 'x'.repeat(MAX_PROXY_BODY_BYTES + 1),
    });
    assert.equal(response.status, 413);
    assert.equal(calls.length, 0);
  });

  test('上游失败返回 502', async () => {
    const app = createApp({
      posthog: {
        fetch: async () => {
          throw new Error('boom');
        },
      },
    });
    const response = await app.request('/hz/e/', {
      method: 'POST',
      body: '{}',
    });
    assert.equal(response.status, 502);
  });

  test('/hz 之外的路径不受影响：GET /api/health 仍返回 200', async () => {
    const { app } = setup();
    const response = await app.request('/api/health');
    assert.equal(response.status, 200);
  });
});

describe('resolvePosthogTarget', () => {
  test('/i/v0/e/ 属于事件主机', () => {
    assert.equal(resolvePosthogTarget('/i/v0/e/'), POSTHOG_EVENT_HOST);
  });

  test('/array/ 和 /static/ 属于资源主机', () => {
    assert.equal(
      resolvePosthogTarget('/array/x/config.js'),
      POSTHOG_ASSET_HOST,
    );
    assert.equal(resolvePosthogTarget('/static/a.js'), POSTHOG_ASSET_HOST);
  });

  test('未知路径返回 null', () => {
    assert.equal(resolvePosthogTarget('/admin'), null);
    assert.equal(resolvePosthogTarget('/s/'), null);
  });
});
