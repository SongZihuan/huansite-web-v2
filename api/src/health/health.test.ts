import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { createApp } from '../app.ts';

describe('GET /api/health', () => {
  test('状态码是 200，status 字段是 ok', async () => {
    const response = await createApp().request('/api/health');
    assert.equal(response.status, 200);
    const body = (await response.json()) as { status?: string };
    assert.equal(body.status, 'ok');
  });

  test('未知的 /api 路径状态码是 404', async () => {
    const response = await createApp().request('/api/unknown');
    assert.equal(response.status, 404);
  });
});
