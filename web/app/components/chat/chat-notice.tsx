import { text } from './text.ts';

/** 错误提示。onRetry 存在时带一个重试按钮。 */
export function ChatNotice(props: { message: string; onRetry?: () => void }) {
  return (
    <div className="chat-notice" role="alert">
      <span>{props.message}</span>
      {props.onRetry ? (
        <button type="button" className="chat-retry" onClick={props.onRetry}>
          {text.retry}
        </button>
      ) : null}
    </div>
  );
}
