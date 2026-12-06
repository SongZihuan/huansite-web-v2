import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ChatAvatar,
  ChatComposer,
  ChatNotice,
  MessageList,
  SuggestionList,
} from '#/components/chat/index.ts';
import { SiteChrome } from '#/components/layout/site-chrome.tsx';
import { Guide } from '#/components/sections/index.ts';
import {
  appendDelta,
  type ChatFailure,
  type ChatMessage,
  canRetry,
  MAX_INPUT_CHARS,
  retryBase,
  streamChat,
  withoutEmptyReplies,
} from '#/lib/chat.ts';
import { pageMeta } from '#/lib/meta.ts';
import { pageByPath } from '#/lib/pages.ts';
import { postPath, posts } from '#/lib/posts.ts';
import { prefersReducedMotion } from '#/lib/scene-runtime.ts';
import { text } from './text.ts';

const page = pageByPath('/chat');

const postCards = posts.map((post) => ({
  href: postPath(post),
  title: post.title,
  summary: post.description,
}));

const failureText: Record<ChatFailure, string> = {
  unavailable: text.chatUnavailable,
  rate_limited: text.chatRateLimited,
  too_long: text.chatTooLong,
  invalid: text.chatInvalid,
  upstream: text.chatUpstream,
  network: text.chatNetwork,
  interrupted: text.chatInterrupted,
};

export const meta = () =>
  pageMeta({
    title: page?.title ?? text.chatTitle,
    description: page?.description ?? text.chatSummary,
    path: '/chat',
  });

/** 已经在页面底部附近时，跟着新内容滚到底；访客往上翻时不打扰。 */
function followBottom(force: boolean) {
  const gap =
    document.documentElement.scrollHeight - window.innerHeight - window.scrollY;
  if (!force && gap > 160) return;
  window.scrollTo({
    top: document.documentElement.scrollHeight,
    behavior: prefersReducedMotion() ? 'auto' : 'smooth',
  });
}

function useChat() {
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

  return { messages, busy, failure, ask, stop, retry };
}

export default function Chat() {
  const chat = useChat();
  const [draft, setDraft] = useState('');
  // 预渲染与无 JS 时为 false：输入框与建议问题保持禁用。
  const [ready, setReady] = useState(false);
  const lastCount = useRef(0);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => setReady(true), []);

  useEffect(() => {
    if (chat.messages.length === 0) return;
    const grew = chat.messages.length !== lastCount.current;
    lastCount.current = chat.messages.length;
    followBottom(grew);
  }, [chat.messages]);

  const started = chat.messages.length > 0;
  const send = (question: string) => {
    if (!chat.busy) setDraft('');
    void chat.ask(question, chat.messages);
  };

  return (
    <SiteChrome currentPath="/chat" variant="narrow">
      <div className={started ? 'chat chat--started' : 'chat'}>
        <div className="chat-intro">
          <ChatAvatar busy={chat.busy} compact={started} />
          <h1 className="chat-heading">{text.chatHeading}</h1>
        </div>
        {started ? (
          <MessageList messages={chat.messages} busy={chat.busy} />
        ) : (
          <SuggestionList
            items={text.chatSuggestions}
            disabled={!ready}
            onPick={(question, byKeyboard) => {
              send(question);
              // 按钮随即消失。键盘用户的焦点交给输入框；触屏点击不弹出软键盘。
              if (byKeyboard) inputRef.current?.focus({ preventScroll: true });
            }}
          />
        )}
        {chat.failure ? (
          <ChatNotice
            message={failureText[chat.failure]}
            onRetry={canRetry(chat.failure) ? chat.retry : undefined}
          />
        ) : null}
        <noscript>
          <p className="chat-noscript">{text.chatNoScript}</p>
        </noscript>
        <ChatComposer
          value={draft}
          placeholder={text.chatPlaceholder}
          maxLength={MAX_INPUT_CHARS}
          busy={chat.busy}
          disabled={!ready}
          onChange={setDraft}
          onSubmit={() => send(draft)}
          onStop={chat.stop}
          inputRef={inputRef}
        />
        {started ? null : (
          <div className="chat-posts">
            <Guide title={text.chatPostsTitle} items={postCards} />
          </div>
        )}
      </div>
    </SiteChrome>
  );
}
