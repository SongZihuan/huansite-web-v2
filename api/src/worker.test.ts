import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import worker from './worker.ts';

describe('Worker fetch', () => {
  test('GET /api/health 的 status 是 ok', async () => {
    const response = await worker.fetch(new Request('http://local/api/health'));
    assert.equal(response.status, 200);
    const body = (await response.json()) as { status?: string };
    assert.equal(body.status, 'ok');
  });
});
