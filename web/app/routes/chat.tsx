import { type RefObject, useEffect, useRef, useState } from 'react';
import {
  ChatAvatar,
  ChatComposer,
  ChatNotice,
  MessageList,
  PostGuide,
  SuggestionList,
} from '#/components/chat/index.ts';
import { StoryPanel } from '#/components/story-hud/index.ts';
import {
  type ChatFailure,
  type ChatMessage,
  canRetry,
  MAX_INPUT_CHARS,
} from '#/lib/chat.ts';
import { pageMeta } from '#/lib/meta.ts';
import { pageByPath } from '#/lib/pages.ts';
import { postPath, posts } from '#/lib/posts.ts';
import config from '#config';
import { useStoryContext } from './story-context.ts';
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
    title: page?.title ?? `${text.chatHeading} - ${config.site.name}`,
    description: page?.description ?? '',
    path: '/chat',
  });

/**
 * 跟随到底：访客在面板里往上翻（离底部超过 160px）时停止跟随，翻回底部或发出新问题时恢复。
 * 用瞬时滚动，避免平滑滚动追不上逐字输出。
 */
function useFollowBottom(
  scroller: RefObject<HTMLDivElement | null>,
  messages: readonly ChatMessage[],
) {
  const follow = useRef(true);
  const lastCount = useRef(0);

  useEffect(() => {
    const node = scroller.current;
    if (!node) return;
    const onScroll = () => {
      follow.current =
        node.scrollHeight - node.clientHeight - node.scrollTop < 160;
    };
    node.addEventListener('scroll', onScroll, { passive: true });
    return () => node.removeEventListener('scroll', onScroll);
  }, [scroller]);

  useEffect(() => {
    const node = scroller.current;
    if (!node || messages.length === 0) return;
    if (messages.length !== lastCount.current) follow.current = true;
    lastCount.current = messages.length;
    if (follow.current) {
      node.scrollTo({ top: node.scrollHeight, behavior: 'instant' });
    }
  }, [scroller, messages]);
}

/** 前台接待员小码的对话面板。无对话时显示建议问题与推荐长文。关闭回到办公室。 */
export default function Chat() {
  const { chat, go } = useStoryContext();
  const [draft, setDraft] = useState('');
  // 预渲染与无 JS 时为 false：输入框与建议问题保持禁用。
  const [ready, setReady] = useState(false);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const scroller = useRef<HTMLDivElement>(null);

  useEffect(() => setReady(true), []);

  useFollowBottom(scroller, chat.messages);

  const started = chat.messages.length > 0;
  const send = (question: string) => {
    if (!chat.busy) setDraft('');
    chat.ask(question, chat.messages);
  };

  return (
    <StoryPanel
      variant="chat"
      labelledBy="chat-heading"
      bodyRef={scroller}
      onClose={() => go('/office')}
    >
      <div className={started ? 'chat chat--started' : 'chat'}>
        <div className="chat-intro">
          <ChatAvatar busy={chat.busy} compact={started} />
          <h1 id="chat-heading" className="chat-heading">
            {text.chatHeading}
          </h1>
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
            <PostGuide title={text.chatPostsTitle} items={postCards} />
          </div>
        )}
      </div>
    </StoryPanel>
  );
}
