/**
 * 前台对话的会话状态。放在体验布局里，打开文章再回到对话时消息仍在。
 * 真正的流式请求模块（#/lib/chat.ts）仅在用户发送消息或重试时按需加载，不进 /office 首包。
 */
import { useCallback, useRef, useState } from 'react';
import type { ChatFailure, ChatMessage } from '#/lib/chat-format.ts';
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
      const history = [...base, { id: id(), role: 'user' as const, content }];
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
      const { appendDelta, streamChat, withoutEmptyReplies } = await import(
        '#/lib/chat.ts'
      );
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
      setMessages(withoutEmptyReplies);
      if (!result.ok && result.failure !== 'aborted') {
        setFailure(result.failure);
      }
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
