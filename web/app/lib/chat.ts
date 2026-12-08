/**
 * 依赖输入：apiFetch、chat-stream.ts 的事件解析与 chat-format.ts 的纯函数。
 * 目标输出：发给 POST /api/chat 的流式请求 streamChat，并转发 chat-format.ts 的全部导出。
 * 任务边界：不持有界面状态，不写文案。按需由 chat-session.ts 动态加载。
 */
import { apiFetch } from './api.ts';
import {
  appendDelta,
  type ChatFailure,
  type ChatMessage,
  type ChatResult,
  type ChatRole,
  canRetry,
  failureFromStatus,
  HISTORY_MESSAGES,
  linkSegments,
  MAX_INPUT_CHARS,
  requestMessages,
  retryBase,
  type TextSegment,
  withoutEmptyReplies,
} from './chat-format.ts';
import { readChatEvents } from './chat-stream.ts';

export {
  appendDelta,
  type ChatFailure,
  type ChatMessage,
  type ChatResult,
  type ChatRole,
  canRetry,
  failureFromStatus,
  HISTORY_MESSAGES,
  linkSegments,
  MAX_INPUT_CHARS,
  requestMessages,
  retryBase,
  type TextSegment,
  withoutEmptyReplies,
};

/** 发问并流式读回答。onDelta 收到每段增量。 */
export async function streamChat(input: {
  messages: readonly ChatMessage[];
  signal: AbortSignal;
  onDelta: (text: string) => void;
}): Promise<ChatResult> {
  try {
    const response = await apiFetch('/api/chat', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ messages: requestMessages(input.messages) }),
      signal: input.signal,
    });
    if (!response.ok || !response.body) {
      return { ok: false, failure: failureFromStatus(response.status) };
    }
    const last = await readChatEvents(response.body, input.onDelta);
    return last?.type === 'done'
      ? { ok: true }
      : { ok: false, failure: 'interrupted' };
  } catch {
    return {
      ok: false,
      failure: input.signal.aborted ? 'aborted' : 'network',
    };
  }
}
