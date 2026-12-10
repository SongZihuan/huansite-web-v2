import assert from 'node:assert/strict';
import { afterEach, describe, test } from 'node:test';
import {
  appendDelta,
  type ChatMessage,
  failureFromStatus,
  HISTORY_MESSAGES,
  linkSegments,
  realMessages,
  requestMessages,
  retryBase,
  streamChat,
  withoutEmptyReplies,
} from './chat.ts';

const realFetch = globalThis.fetch;
afterEach(() => {
  globalThis.fetch = realFetch;
});

function message(id: string, role: ChatMessage['role'], content: string) {
  return { id, role, content };
}

describe('对话请求', () => {
  test('503 对应 unavailable，429 对应 rate_limited', () => {
    assert.equal(failureFromStatus(503), 'unavailable');
    assert.equal(failureFromStatus(429), 'rate_limited');
  });

  test('429 且 error 是 daily_limit 时对应 daily_limit', () => {
    assert.equal(failureFromStatus(429, 'daily_limit'), 'daily_limit');
    assert.equal(failureFromStatus(429, 'rate_limited'), 'rate_limited');
  });

  test('streamChat 收到每日上限的 429 时 failure 是 daily_limit', async () => {
    globalThis.fetch = async () =>
      new Response('{"error":"daily_limit","message":"x"}', { status: 429 });
    const result = await streamChat({
      messages: [message('1', 'user', '你好')],
      signal: new AbortController().signal,
      onDelta: () => {},
    });
    assert.deepEqual(result, { ok: false, failure: 'daily_limit' });
  });

  test('streamChat 收到读不出 JSON 的 429 时 failure 是 rate_limited', async () => {
    globalThis.fetch = async () => new Response('slow down', { status: 429 });
    const result = await streamChat({
      messages: [message('1', 'user', '你好')],
      signal: new AbortController().signal,
      onDelta: () => {},
    });
    assert.deepEqual(result, { ok: false, failure: 'rate_limited' });
  });

  test('请求只带最近 HISTORY_MESSAGES 条，且从 user 开始', () => {
    const list = Array.from({ length: HISTORY_MESSAGES + 3 }, (_, index) =>
      message(
        String(index),
        index % 2 ? 'assistant' : 'user',
        `第 ${index} 条`,
      ),
    );
    const sent = requestMessages(list);
    assert.equal(sent.length <= HISTORY_MESSAGES, true);
    assert.equal(sent[0]?.role, 'user');
  });

  test('请求里没有空的回答', () => {
    const sent = requestMessages([
      message('1', 'user', '你好'),
      message('2', 'assistant', ''),
      message('3', 'user', '在吗'),
    ]);
    assert.deepEqual(
      sent.map((item) => item.content),
      ['你好', '在吗'],
    );
  });

  test('请求里没有每日上限时本地补的 AI 消息', () => {
    const sent = requestMessages([
      message('1', 'user', '你好'),
      {
        ...message('2', 'assistant', '今天部门聚餐，有事咱明天再办。'),
        local: true,
      },
      message('3', 'user', '在吗'),
    ]);
    assert.deepEqual(
      sent.map((item) => item.content),
      ['你好', '在吗'],
    );
  });

  test('realMessages 去掉本地补的消息，保留真实对话', () => {
    const kept = realMessages([
      message('1', 'user', '你好'),
      {
        ...message('2', 'assistant', '今天部门聚餐，有事咱明天再办。'),
        local: true,
      },
    ]);
    assert.deepEqual(
      kept.map((item) => item.id),
      ['1'],
    );
  });

  test('streamChat 收到 503 时 failure 是 unavailable', async () => {
    globalThis.fetch = async () =>
      new Response('{"error":"unavailable"}', { status: 503 });
    const result = await streamChat({
      messages: [message('1', 'user', '你好')],
      signal: new AbortController().signal,
      onDelta: () => {},
    });
    assert.deepEqual(result, { ok: false, failure: 'unavailable' });
  });

  test('streamChat 网络出错时 failure 是 network', async () => {
    globalThis.fetch = async () => {
      throw new TypeError('offline');
    };
    const result = await streamChat({
      messages: [message('1', 'user', '你好')],
      signal: new AbortController().signal,
      onDelta: () => {},
    });
    assert.deepEqual(result, { ok: false, failure: 'network' });
  });

  test('streamChat 读到 done 时 ok 是 true，增量依次交出', async () => {
    globalThis.fetch = async () =>
      new Response(
        'data: {"type":"delta","text":"嗨"}\n\ndata: {"type":"done"}\n\n',
        { headers: { 'content-type': 'text/event-stream' } },
      );
    const texts: string[] = [];
    const result = await streamChat({
      messages: [message('1', 'user', '你好')],
      signal: new AbortController().signal,
      onDelta: (text) => texts.push(text),
    });
    assert.deepEqual([result, texts], [{ ok: true }, ['嗨']]);
  });
});

describe('消息列表', () => {
  test('appendDelta 只改指定 id 的内容', () => {
    const list = appendDelta(
      [message('a', 'user', '问'), message('b', 'assistant', '答')],
      'b',
      '案',
    );
    assert.equal(list[1]?.content, '答案');
  });

  test('withoutEmptyReplies 去掉空的回答', () => {
    const list = withoutEmptyReplies([
      message('a', 'user', '问'),
      message('b', 'assistant', ''),
    ]);
    assert.deepEqual(
      list.map((item) => item.id),
      ['a'],
    );
  });

  test('retryBase 退回到最后一个问题之前', () => {
    const result = retryBase([
      message('a', 'user', '一'),
      message('b', 'assistant', '答'),
      message('c', 'user', '二'),
    ]);
    assert.deepEqual(
      [result?.base.map((item) => item.id), result?.question],
      [['a', 'b'], '二'],
    );
  });

  test('linkSegments 切出站内长文路径和完整网址', () => {
    const links = linkSegments(
      '看 /writing/indie-developer-agent，或 https://invest.song-zh.com 。',
    )
      .filter((segment) => segment.kind === 'link')
      .map((segment) => segment.text);
    assert.deepEqual(links, [
      '/writing/indie-developer-agent',
      'https://invest.song-zh.com',
    ]);
  });

  test('linkSegments 把旧地址 /chat 指到 /office/chat', () => {
    const link = linkSegments('去 /chat 聊聊').find(
      (segment) => segment.kind === 'link',
    );
    assert.equal(link?.kind === 'link' ? link.href : null, '/office/chat');
  });

  test('linkSegments 的网址不吞掉紧跟的中文和句末标点', () => {
    const segments = linkSegments(
      '打开 https://invest.song-zh.com就行，或 https://x.com/a.',
    );
    assert.deepEqual(
      segments.map((segment) => [segment.kind, segment.text]),
      [
        ['text', '打开 '],
        ['link', 'https://invest.song-zh.com'],
        ['text', '就行，或 '],
        ['link', 'https://x.com/a'],
        ['text', '.'],
      ],
    );
  });

  test('linkSegments 不把 a/projects 当成站内路径', () => {
    const segments = linkSegments('a/projects');
    assert.deepEqual(segments, [
      { kind: 'text', start: 0, text: 'a/projects' },
    ]);
  });
});
