import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { HISTORY_MESSAGES, MAX_INPUT_MESSAGES } from './limits.ts';
import { parseChatRequest } from './messages.ts';

function turns(count: number) {
  return Array.from({ length: count }, (_, index) => ({
    role: index % 2 === 0 ? 'user' : 'assistant',
    content: `第 ${index} 条`,
  }));
}

describe('parseChatRequest', () => {
  test('最后一条是 assistant 时 error 是 invalid_messages', () => {
    const result = parseChatRequest({ messages: turns(2) });
    assert.deepEqual(result, { ok: false, error: 'invalid_messages' });
  });

  test('空白内容的 error 是 invalid_messages', () => {
    const result = parseChatRequest({
      messages: [{ role: 'user', content: '   ' }],
    });
    assert.deepEqual(result, { ok: false, error: 'invalid_messages' });
  });

  test('超过 MAX_INPUT_MESSAGES 条时 error 是 invalid_messages', () => {
    const result = parseChatRequest({
      messages: turns(MAX_INPUT_MESSAGES + 1),
    });
    assert.deepEqual(result, { ok: false, error: 'invalid_messages' });
  });

  test('只保留最近 HISTORY_MESSAGES 条，且第一条是 user', () => {
    const result = parseChatRequest({ messages: turns(HISTORY_MESSAGES + 3) });
    assert.ok(result.ok);
    assert.equal(result.messages.length <= HISTORY_MESSAGES, true);
    assert.equal(result.messages[0]?.role, 'user');
  });

  test('多余字段被丢弃', () => {
    const result = parseChatRequest({
      messages: [{ role: 'user', content: '你好', name: 'x' }],
    });
    assert.deepEqual(result, {
      ok: true,
      messages: [{ role: 'user', content: '你好' }],
    });
  });
});
