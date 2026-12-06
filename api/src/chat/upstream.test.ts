import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { createSseDataParser, deltaText, relayStream } from './upstream.ts';

describe('上游 SSE 解析', () => {
  test('跨块的 data 行拼完整后再交出', () => {
    const parse = createSseDataParser();
    assert.deepEqual(parse('data: {"a"'), []);
    assert.deepEqual(parse(':1}\n\ndata: [DONE]\n'), ['{"a":1}', '[DONE]']);
  });

  test('deltaText 取 choices[0].delta.content，坏 JSON 返回空串', () => {
    assert.equal(deltaText('{"choices":[{"delta":{"content":"嗨"}}]}'), '嗨');
    assert.equal(deltaText('{oops'), '');
  });

  test('上游长时间无数据时以 error 事件结束', async () => {
    const stalled = new ReadableStream<Uint8Array>({ start() {} });
    const text = await new Response(
      relayStream(stalled, new AbortController(), 10),
    ).text();
    assert.equal(text.includes('"type":"error"'), true);
  });
});
