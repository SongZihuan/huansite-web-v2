/**
 * 前台对话的会话状态。放在体验布局里，打开文章再回到对话时消息仍在。
 */
import { useCallback, useRef, useState } from 'react';
import {
  appendDelta,
  type ChatFailure,
  type ChatMessage,
  retryBase,
  streamChat,
  withoutEmptyReplies,
} from '#/lib/chat.ts';

export type ChatSession = {
  readonly messages: readonly ChatMessage[];
  readonly busy: boolean;
  readonly failure: ChatFailure | null;
  readonly ask: (question: string, base: readonly ChatMessage[]) => void;
  readonly stop: () => void;
  readonly retry: () => void;
};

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
      const result = await streamChat({
        messages: history,
        signal: controller.signal,
        onDelta: (delta) =>
          setMessages((list) => appendDelta(list, replyId, delta)),
      });
      abortRef.current = null;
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
    const target = retryBase(withoutEmptyReplies(messages));
    if (target) void ask(target.question, target.base);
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
