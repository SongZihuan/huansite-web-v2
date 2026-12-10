import {
  HISTORY_MESSAGES,
  MAX_ASSISTANT_CHARS,
  MAX_INPUT_MESSAGES,
  MAX_USER_CHARS,
} from './limits.ts';

export type ChatMessage = {
  readonly role: 'user' | 'assistant';
  readonly content: string;
};

export type ParsedChat =
  | { readonly ok: true; readonly messages: ChatMessage[] }
  | {
      readonly ok: false;
      readonly error: 'invalid_messages' | 'message_too_long';
    };

type Item = ChatMessage | 'invalid' | 'too_long';

function isRecord(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value);
}

function parseItem(value: unknown): Item {
  if (!isRecord(value)) return 'invalid';
  const { role, content } = value;
  if (role !== 'user' && role !== 'assistant') return 'invalid';
  if (typeof content !== 'string' || !content.trim()) return 'invalid';
  const chars = [...content.trim()];
  if (role === 'user') {
    return chars.length > MAX_USER_CHARS
      ? 'too_long'
      : { role, content: chars.join('') };
  }
  // 历史里的 AI 回答由客户端提交，不可信：超长的部分截掉，不拒绝整个请求。
  return { role, content: chars.slice(0, MAX_ASSISTANT_CHARS).join('') };
}

/** 只保留最近 HISTORY_MESSAGES 条，并让第一条是访客的消息。 */
export function recentHistory(messages: readonly ChatMessage[]): ChatMessage[] {
  const recent = messages.slice(-HISTORY_MESSAGES);
  const firstUser = recent.findIndex((message) => message.role === 'user');
  return firstUser < 0 ? [] : recent.slice(firstUser);
}

/**
 * 请求体必须是 {"messages":[{"role":"user"|"assistant","content":"…"}]}。
 * 最后一条必须是访客的消息。多余字段丢弃。
 */
export function parseChatRequest(value: unknown): ParsedChat {
  if (!isRecord(value) || !Array.isArray(value.messages)) {
    return { ok: false, error: 'invalid_messages' };
  }
  const list: unknown[] = value.messages;
  if (list.length === 0 || list.length > MAX_INPUT_MESSAGES) {
    return { ok: false, error: 'invalid_messages' };
  }
  const items = list.map(parseItem);
  if (items.includes('invalid'))
    return { ok: false, error: 'invalid_messages' };
  if (items.includes('too_long'))
    return { ok: false, error: 'message_too_long' };
  const messages = items as ChatMessage[];
  if (messages.at(-1)?.role !== 'user') {
    return { ok: false, error: 'invalid_messages' };
  }
  return { ok: true, messages: recentHistory(messages) };
}
