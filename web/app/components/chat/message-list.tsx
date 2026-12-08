import { type ChatMessage, linkSegments } from '#/lib/chat-format.ts';
import { text } from './text.ts';

function MessageText(props: { content: string }) {
  return (
    <>
      {linkSegments(props.content).map((segment) =>
        segment.kind === 'link' ? (
          <a
            key={segment.start}
            className="chat-link"
            href={segment.href}
            rel={segment.href.startsWith('http') ? 'noopener' : undefined}
          >
            {segment.text}
          </a>
        ) : (
          <span key={segment.start}>{segment.text}</span>
        ),
      )}
    </>
  );
}

function Bubble(props: { message: ChatMessage; streaming: boolean }) {
  const { message } = props;
  const mine = message.role === 'user';
  const empty = !message.content;
  return (
    <li className={`chat-msg chat-msg--${mine ? 'user' : 'assistant'}`}>
      <span className="sr-only">{mine ? text.you : text.twin}：</span>
      {empty && props.streaming ? (
        <span className="chat-typing">
          <span className="sr-only">{text.answering}</span>
          <span className="chat-typing-dot" aria-hidden="true" />
          <span className="chat-typing-dot" aria-hidden="true" />
          <span className="chat-typing-dot" aria-hidden="true" />
        </span>
      ) : (
        <MessageText content={message.content} />
      )}
    </li>
  );
}

/** 消息列表。回答流式输出期间 aria-busy，读屏在整段结束后再念。 */
export function MessageList(props: {
  messages: readonly ChatMessage[];
  busy: boolean;
}) {
  const lastId = props.messages.at(-1)?.id;
  return (
    <div
      className="chat-log"
      role="log"
      aria-live="polite"
      aria-label={text.log}
      aria-busy={props.busy}
    >
      <ol className="chat-list">
        {props.messages.map((message) => (
          <Bubble
            key={message.id}
            message={message}
            streaming={props.busy && message.id === lastId}
          />
        ))}
      </ol>
    </div>
  );
}
