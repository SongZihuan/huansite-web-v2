import { type RefObject, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation } from 'react-router';
import {
  ChatComposer,
  ChatNotice,
  MessageList,
  PostGuide,
  SuggestionList,
} from '#/components/chat/index.ts';
import {
  isStoryPanelHidden,
  StoryPanel,
} from '#/components/story-hud/story-panel.tsx';
import {
  type ChatFailure,
  type ChatMessage,
  canRetry,
  MAX_INPUT_CHARS,
} from '#/lib/chat-format.ts';
import { localeFromPathname } from '#/lib/locale.ts';
import { officePostPath, sortPostsByDate } from '#/lib/post-model.ts';
import { withOfficeLocale } from '#/lib/story-route.ts';
import type { Route } from './+types/office-chat';
import { officeStaticMeta } from './office-meta.ts';
import { text } from './office-text.ts';
import { trackOffice } from './story-analytics.ts';
import { useStoryContext } from './story-context.ts';

const failureText: Record<ChatFailure, string> = {
  unavailable: text.chatUnavailable,
  rate_limited: text.chatRateLimited,
  daily_limit: text.chatDailyLimit,
  too_long: text.chatTooLong,
  invalid: text.chatInvalid,
  upstream: text.chatUpstream,
  network: text.chatNetwork,
  interrupted: text.chatInterrupted,
};

export function meta({ location }: Route.MetaArgs) {
  return officeStaticMeta(location.pathname, true);
}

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

/**
 * 3D 办公室前台接待员小码的对话面板。关闭回到办公室大厅。
 * 页面 h1 放在面板外（视觉隐藏，文字与面板顶部看得见的问候相同）：面板在加载阶段带
 * aria-hidden 与 inert，h1 不能在里面；面板里看得见的问候对读屏隐藏，避免读两遍。
 */
export default function OfficeChat() {
  const { chat, go, panelAutoFocus, postSummaries, layerPhase } =
    useStoryContext();
  const pathname = useLocation().pathname;
  const locale = localeFromPathname(pathname);
  const [draft, setDraft] = useState('');
  const [ready, setReady] = useState(false);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const scroller = useRef<HTMLDivElement>(null);

  const featuredPost = useMemo(() => {
    const post = sortPostsByDate(postSummaries)[0];
    if (!post) return [];
    return [
      {
        href: withOfficeLocale(officePostPath(post), pathname),
        title: post.title,
      },
    ];
  }, [postSummaries, pathname]);

  useEffect(() => setReady(true), []);

  useFollowBottom(scroller, chat.messages);

  const started = chat.messages.length > 0;
  const send = (question: string, source: 'composer' | 'suggestion') => {
    const content = question.trim();
    if (content && !chat.busy) {
      trackOffice('office_chat_message_sent', {
        source,
        suggestion_index:
          source === 'suggestion'
            ? (text.chatSuggestions as readonly string[]).indexOf(question)
            : null,
        turn_index: chat.messages.filter((m) => m.role === 'user').length + 1,
        input_chars: content.length,
      });
    }
    if (!chat.busy) setDraft('');
    chat.ask(question, chat.messages);
  };

  return (
    <>
      <h1 id="chat-heading" className="story-caption">
        {text.chatHeading}
      </h1>
      <StoryPanel
        variant="chat"
        labelledBy="chat-heading"
        autoFocus={panelAutoFocus}
        hidden={isStoryPanelHidden(layerPhase)}
        bodyRef={scroller}
        locale={locale}
        onClose={() => go(withOfficeLocale('/office/floor', pathname))}
      >
        <div className={started ? 'chat chat--started' : 'chat'}>
          <div className="chat-intro">
            <p className="chat-heading" aria-hidden="true">
              {text.chatHeading}
            </p>
          </div>
          {started ? null : (
            <SuggestionList
              items={text.chatSuggestions}
              disabled={!ready}
              onPick={(question, byKeyboard) => {
                send(question, 'suggestion');
                if (byKeyboard)
                  inputRef.current?.focus({ preventScroll: true });
              }}
            />
          )}
          {started ? (
            <MessageList messages={chat.messages} busy={chat.busy} />
          ) : null}
          {chat.failure ? (
            <ChatNotice
              message={failureText[chat.failure]}
              onRetry={canRetry(chat.failure) ? chat.retry : undefined}
            />
          ) : null}
          <noscript>
            <p className="chat-noscript">{text.chatNoScript}</p>
          </noscript>
          {started ? null : (
            <div className="chat-posts">
              <PostGuide title={text.chatPostsTitle} items={featuredPost} />
            </div>
          )}
          <ChatComposer
            value={draft}
            placeholder={text.chatPlaceholder}
            maxLength={MAX_INPUT_CHARS}
            busy={chat.busy}
            disabled={!ready}
            onChange={setDraft}
            onSubmit={() => send(draft, 'composer')}
            onStop={chat.stop}
            inputRef={inputRef}
          />
        </div>
      </StoryPanel>
    </>
  );
}
