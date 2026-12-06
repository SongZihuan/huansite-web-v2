import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { createChatEventParser, readChatEvents } from './chat-stream.ts';

function body(...chunks: string[]): ReadableStream<Uint8Array> {
  const encoder = new TextEncoder();
  return new ReadableStream({
    start(controller) {
      for (const chunk of chunks) controller.enqueue(encoder.encode(chunk));
      controller.close();
    },
  });
}

describe('对话事件解析', () => {
  test('半行留到下一段再解析', () => {
    const parse = createChatEventParser();
    assert.deepEqual(parse('data: {"type":"delta",'), []);
    assert.deepEqual(parse('"text":"嗨"}\n\n'), [
      { type: 'delta', text: '嗨' },
    ]);
  });

  test('坏 JSON 和未知类型被跳过', () => {
    const parse = createChatEventParser();
    assert.deepEqual(parse('data: {oops\n\ndata: {"type":"x"}\n\n'), []);
  });

  test('readChatEvents 按顺序交出增量，返回 done', async () => {
    const texts: string[] = [];
    const last = await readChatEvents(
      body(
        'data: {"type":"delta","text":"你"}\n\n',
        'data: {"type":"delta","text":"好"}\n\ndata: {"type":"done"}\n\n',
      ),
      (text) => texts.push(text),
    );
    assert.deepEqual(texts, ['你', '好']);
    assert.deepEqual(last, { type: 'done' });
  });

  test('流在 done 之前结束时返回 null', async () => {
    const last = await readChatEvents(
      body('data: {"type":"delta","text":"半"}\n\n'),
      () => {},
    );
    assert.equal(last, null);
  });
});
