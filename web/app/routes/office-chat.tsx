import { type RefObject, useEffect, useMemo, useRef, useState } from 'react';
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
import { pageMeta } from '#/lib/meta.ts';
import { officePostPath, sortPostsByDate } from '#/lib/post-model.ts';
import { staticPageByPath } from '#/lib/site-meta.ts';
import config from '#config';
import { trackOffice } from './story-analytics.ts';
import { useStoryContext } from './story-context.ts';
import { text } from './text.ts';

const page = staticPageByPath('/office/chat');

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

export const meta = () =>
  pageMeta({
    title: page?.title ?? `${text.chatHeading} - ${config.site.name}`,
    description: page?.description ?? '',
    path: '/office/chat',
    canonicalPath: page?.canonicalPath,
    image: page?.ogImage,
    imageAlt: page?.ogImageAlt,
  });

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

/** 3D 办公室前台接待员小码的对话面板。关闭回到办公室大厅。 */
export default function OfficeChat() {
  const { chat, go, panelAutoFocus, postSummaries, layerPhase } =
    useStoryContext();
  const [draft, setDraft] = useState('');
  const [ready, setReady] = useState(false);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const scroller = useRef<HTMLDivElement>(null);

  const featuredPost = useMemo(() => {
    const post = sortPostsByDate(postSummaries)[0];
    if (!post) return [];
    return [{ href: officePostPath(post), title: post.title }];
  }, [postSummaries]);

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
    <StoryPanel
      variant="chat"
      labelledBy="chat-heading"
      autoFocus={panelAutoFocus}
      hidden={isStoryPanelHidden(layerPhase)}
      bodyRef={scroller}
      onClose={() => go('/office/floor')}
    >
      <div className={started ? 'chat chat--started' : 'chat'}>
        <div className="chat-intro">
          <h1 id="chat-heading" className="chat-heading">
            {text.chatHeading}
          </h1>
        </div>
        {started ? null : (
          <SuggestionList
            items={text.chatSuggestions}
            disabled={!ready}
            onPick={(question, byKeyboard) => {
              send(question, 'suggestion');
              if (byKeyboard) inputRef.current?.focus({ preventScroll: true });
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
  );
}
