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

function distanceToBottom(): number {
  return (
    document.documentElement.scrollHeight - window.innerHeight - window.scrollY
  );
}

/**
 * 跟随到底：访客自己往上翻（滚动事件里离底部超过 160px）时停止跟随，
 * 翻回底部或发出新问题时恢复。内容变高不触发滚动事件，所以长段回答不会中断跟随。
 * 用瞬时滚动，避免平滑滚动追不上逐字输出。
 */
function useFollowBottom(messages: readonly ChatMessage[]) {
  const follow = useRef(true);
  const lastCount = useRef(0);

  useEffect(() => {
    const onScroll = () => {
      follow.current = distanceToBottom() < 160;
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    if (messages.length === 0) return;
    if (messages.length !== lastCount.current) follow.current = true;
    lastCount.current = messages.length;
    if (follow.current) {
      // 显式 instant：html 设了 scroll-behavior: smooth，平滑滚动中途的滚动事件会被误判为访客上翻。
      window.scrollTo({
        top: document.documentElement.scrollHeight,
        behavior: 'instant',
      });
    }
  }, [messages]);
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
  const inputRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => setReady(true), []);

  useFollowBottom(chat.messages);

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
