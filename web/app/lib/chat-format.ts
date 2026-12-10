/**
 * 依赖输入：无外部网络或状态依赖。
 * 目标输出：对话消息类型、输入上限、错误状态映射、消息列表纯函数与回答内链接切分。
 * 任务边界：纯函数模块，不发起 fetch 请求、不解析 SSE 流；供 UI 组件轻量引用。
 */

/** 与后端 HISTORY_MESSAGES 一致：只发最近 5 条（当前问题加前两轮问答）。 */
export const HISTORY_MESSAGES = 5;
/** 与后端 MAX_USER_CHARS 一致。 */
export const MAX_INPUT_CHARS = 500;

export type ChatRole = 'user' | 'assistant';

export type ChatMessage = {
  readonly id: string;
  readonly role: ChatRole;
  readonly content: string;
  /** 只在页面上显示、不是真实对话的消息（每日上限时由前端补的一条 AI 消息）。不发给后端。 */
  readonly local?: boolean;
};

/** 是真实对话里的消息：不是本地补的，内容也不是空白。 */
function isReal(message: ChatMessage): boolean {
  return !message.local && message.content.trim().length > 0;
}

/** 去掉本地补的消息，只留真实对话。 */
export function realMessages(messages: readonly ChatMessage[]): ChatMessage[] {
  return messages.filter((message) => !message.local);
}

export type ChatFailure =
  | 'unavailable'
  | 'rate_limited'
  | 'daily_limit'
  | 'too_long'
  | 'invalid'
  | 'upstream'
  | 'network'
  | 'interrupted';

export type ChatResult =
  | { readonly ok: true }
  | { readonly ok: false; readonly failure: ChatFailure | 'aborted' };

/** code 是失败响应 JSON 里的 error 字段：429 靠它分清每 IP 限流和每日上限。 */
export function failureFromStatus(status: number, code?: string): ChatFailure {
  if (status === 503) return 'unavailable';
  if (status === 429)
    return code === 'daily_limit' ? 'daily_limit' : 'rate_limited';
  if (status === 413) return 'too_long';
  if (status === 400 || status === 415) return 'invalid';
  return 'upstream';
}

/** 能重试的错误：网络、上游、中断。 */
export function canRetry(failure: ChatFailure): boolean {
  return (
    failure === 'network' || failure === 'upstream' || failure === 'interrupted'
  );
}

/** 请求体里的 messages：只从真实对话构建（去掉本地补的消息和空回答），只留最近 HISTORY_MESSAGES 条，且从访客开始。 */
export function requestMessages(
  messages: readonly ChatMessage[],
): { role: ChatRole; content: string }[] {
  const recent = messages
    .filter(isReal)
    .slice(-HISTORY_MESSAGES)
    .map(({ role, content }) => ({ role, content }));
  const first = recent.findIndex((message) => message.role === 'user');
  return first < 0 ? [] : recent.slice(first);
}

export function appendDelta(
  messages: readonly ChatMessage[],
  id: string,
  text: string,
): ChatMessage[] {
  return messages.map((message) =>
    message.id === id
      ? { ...message, content: message.content + text }
      : message,
  );
}

export function withoutEmptyReplies(
  messages: readonly ChatMessage[],
): ChatMessage[] {
  return messages.filter(
    (message) => message.role === 'user' || message.content.length > 0,
  );
}

/** 重试：退回到最后一个问题之前，并取出这个问题。 */
export function retryBase(
  messages: readonly ChatMessage[],
): { base: ChatMessage[]; question: string } | null {
  const index = messages.findLastIndex((message) => message.role === 'user');
  if (index < 0) return null;
  return {
    base: messages.slice(0, index),
    question: messages[index]?.content ?? '',
  };
}

/** start 是片段在原文里的起点，可作 React key。 */
export type TextSegment =
  | { readonly kind: 'text'; readonly start: number; readonly text: string }
  | {
      readonly kind: 'link';
      readonly start: number;
      readonly text: string;
      readonly href: string;
    };

// 网址只认 ASCII 的 URL 字符，紧跟的中文不会被吞进链接。
const LINK =
  /https?:\/\/[A-Za-z0-9\-._~:/?#[\]@!$&'*+,;=%]+|\/(?:office(?:\/(?:floor|chat|projects|writing\/[a-z0-9-]+))?|writing\/[a-z0-9-]+|writing|projects|about|chat)\b/g;
// 旧地址 /chat 已迁到 /office/chat，回答里偶尔还会出现。
const LEGACY_PATH: Readonly<Record<string, string>> = {
  '/chat': '/office/chat',
};
// 句末的标点不算网址的一部分。
const TRAILING = /[.,;:!?'\]]+$/;

/** 把回答切成文本和链接：完整网址，以及站内的 /writing/<slug>、/projects、/office、/chat。 */
export function linkSegments(text: string): TextSegment[] {
  const segments: TextSegment[] = [];
  let last = 0;
  for (const match of text.matchAll(LINK)) {
    const start = match.index ?? 0;
    const before = text.slice(last, start);
    // 前面紧跟字母或数字时不是独立路径，例如 a/projects。
    if (match[0].startsWith('/') && /[\w/]$/.test(before)) continue;
    const link = match[0].replace(TRAILING, '');
    if (before) segments.push({ kind: 'text', start: last, text: before });
    segments.push({
      kind: 'link',
      start,
      text: link,
      href: LEGACY_PATH[link] ?? link,
    });
    last = start + link.length;
  }
  const rest = text.slice(last);
  if (rest) segments.push({ kind: 'text', start: last, text: rest });
  return segments;
}
