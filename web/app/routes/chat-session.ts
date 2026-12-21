/**
 * 前台对话的会话状态。放在体验布局里，打开文章再回到对话时消息仍在。
 * 真正的流式请求模块（#/lib/chat.ts）仅在用户发送消息或重试时按需加载，不进 /office 首包。
 */
import { useCallback, useRef, useState } from 'react';
import {
  type ChatFailure,
  type ChatMessage,
  realMessages,
  withoutEmptyReplies,
} from '#/lib/chat-format.ts';
import { text } from './office-text.ts';
import { trackOffice } from './story-analytics.ts';

export type ChatSession = {
  readonly messages: readonly ChatMessage[];
  readonly busy: boolean;
  readonly failure: ChatFailure | null;
  readonly ask: (question: string, base: readonly ChatMessage[]) => void;
  readonly stop: () => void;
  readonly retry: () => void;
};

/** 回答结束的结果：成功、访客点了停止，或失败类型。 */
function replyOutcome(failure: string | null): string {
  if (failure === null) return 'ok';
  return failure === 'aborted' ? 'stopped' : failure;
}

/** 回答结束后的消息列表：去掉空回答；每日上限时在访客那条消息后面补一条只用于显示的 AI 消息。 */
function finishReply(
  list: readonly ChatMessage[],
  failure: ChatFailure | 'aborted' | null,
  id: () => string,
): ChatMessage[] {
  const kept = withoutEmptyReplies(list);
  if (!isDailyLimit(failure)) return kept;
  return [
    ...kept,
    {
      id: id(),
      role: 'assistant',
      content: text.chatDailyLimit,
      local: true,
    },
  ];
}

function isDailyLimit(failure: string | null): boolean {
  return failure === 'daily_limit';
}

/** 用提示条显示的失败。每日上限改成一条 AI 消息，访客点停止也不提示。 */
function noticeFailure(
  failure: ChatFailure | 'aborted' | null,
): ChatFailure | null {
  if (failure === null || failure === 'aborted' || isDailyLimit(failure)) {
    return null;
  }
  return failure;
}

export function useChatSession(): ChatSession {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<ChatFailure | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const nextId = useRef(0);

  const ask = useCallback(
    async (question: string, base: readonly ChatMessage[]) => {
      const content = question.trim();
      if (!content || abortRef.current) return;
      const id = () => `m${nextId.current++}`;
      // 本地补的消息（每日上限提示）不是真实对话，不进这次请求，也不留在列表里。
      const history = [
        ...realMessages(base),
        { id: id(), role: 'user' as const, content },
      ];
      const replyId = id();
      const controller = new AbortController();
      abortRef.current = controller;
      setMessages([
        ...history,
        { id: replyId, role: 'assistant', content: '' },
      ]);
      setFailure(null);
      setBusy(true);
      const startedAt = performance.now();
      const { appendDelta, streamChat } = await import('#/lib/chat.ts');
      const result = await streamChat({
        messages: history,
        signal: controller.signal,
        onDelta: (delta) =>
          setMessages((list) => appendDelta(list, replyId, delta)),
      });
      abortRef.current = null;
      trackOffice('office_chat_reply_finished', {
        outcome: replyOutcome(result.ok ? null : result.failure),
        latency_ms: Math.round(performance.now() - startedAt),
      });
      setBusy(false);
      const failure = result.ok ? null : result.failure;
      setMessages((list) => finishReply(list, failure, id));
      setFailure(noticeFailure(failure));
    },
    [],
  );

  const stop = useCallback(() => abortRef.current?.abort(), []);

  const retry = useCallback(() => {
    void (async () => {
      const { retryBase, withoutEmptyReplies } = await import('#/lib/chat.ts');
      const target = retryBase(withoutEmptyReplies(messages));
      if (target) void ask(target.question, target.base);
    })();
  }, [ask, messages]);

  return {
    messages,
    busy,
    failure,
    ask: (question, base) => void ask(question, base),
    stop,
    retry,
  };
}
