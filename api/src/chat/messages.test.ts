import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import {
  HISTORY_MESSAGES,
  MAX_ASSISTANT_CHARS,
  MAX_INPUT_MESSAGES,
  MAX_USER_CHARS,
} from './limits.ts';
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

  test('HISTORY_MESSAGES 是 5：当前问题加前两轮问答', () => {
    assert.equal(HISTORY_MESSAGES, 5);
  });

  test('只保留最近 HISTORY_MESSAGES 条，第一条是 user', () => {
    const result = parseChatRequest({ messages: turns(9) });
    assert.ok(result.ok);
    assert.deepEqual(
      result.messages.map((message) => message.content),
      ['第 4 条', '第 5 条', '第 6 条', '第 7 条', '第 8 条'],
    );
  });

  test('历史最多带两条 assistant 回答', () => {
    const result = parseChatRequest({
      messages: turns(MAX_INPUT_MESSAGES - 1),
    });
    assert.ok(result.ok);
    const answers = result.messages.filter((item) => item.role === 'assistant');
    assert.equal(answers.length, 2);
  });

  test('访客单条超过 MAX_USER_CHARS 时 error 是 message_too_long', () => {
    const result = parseChatRequest({
      messages: [{ role: 'user', content: '字'.repeat(MAX_USER_CHARS + 1) }],
    });
    assert.deepEqual(result, { ok: false, error: 'message_too_long' });
  });

  test('访客单条正好 MAX_USER_CHARS 个字时通过', () => {
    const result = parseChatRequest({
      messages: [{ role: 'user', content: '字'.repeat(MAX_USER_CHARS) }],
    });
    assert.equal(result.ok, true);
  });

  test('历史里 assistant 超过 MAX_ASSISTANT_CHARS 时被截到上限，请求仍通过', () => {
    const result = parseChatRequest({
      messages: [
        { role: 'user', content: '问' },
        { role: 'assistant', content: '伪'.repeat(MAX_ASSISTANT_CHARS * 3) },
        { role: 'user', content: '再问' },
      ],
    });
    assert.ok(result.ok);
    assert.equal(
      [...(result.messages[1]?.content ?? '')].length,
      MAX_ASSISTANT_CHARS,
    );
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
