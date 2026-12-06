import type { FormEvent, KeyboardEvent, Ref } from 'react';
import { text } from './text.ts';

/**
 * 底部输入框。Enter 发送，Shift+Enter 换行，输入法组字时的 Enter 不发送。
 * busy 时按钮变成「停止」。disabled 用在水合之前（无 JS 时不可用）。
 */
export function ChatComposer(props: {
  value: string;
  placeholder: string;
  maxLength: number;
  busy: boolean;
  disabled: boolean;
  onChange: (value: string) => void;
  onSubmit: () => void;
  onStop: () => void;
  inputRef?: Ref<HTMLTextAreaElement>;
}) {
  const canSend = !props.disabled && !props.busy && props.value.trim() !== '';

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (props.busy) props.onStop();
    else if (canSend) props.onSubmit();
  };

  const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key !== 'Enter' || event.shiftKey) return;
    if (event.nativeEvent.isComposing) return;
    event.preventDefault();
    if (canSend) props.onSubmit();
  };

  return (
    <form className="chat-composer" onSubmit={submit}>
      <div className="chat-composer-box">
        <textarea
          ref={props.inputRef}
          className="chat-input"
          aria-label={text.input}
          placeholder={props.placeholder}
          rows={1}
          maxLength={props.maxLength}
          value={props.value}
          disabled={props.disabled}
          onChange={(event) => props.onChange(event.target.value)}
          onKeyDown={onKeyDown}
          enterKeyHint="send"
        />
        <button
          type="submit"
          className={`chat-send${props.busy ? ' chat-send--stop' : ''}`}
          disabled={props.busy ? false : !canSend}
          aria-label={props.busy ? text.stop : text.send}
        >
          <span
            className={props.busy ? 'chat-send-stop' : 'chat-send-arrow'}
            aria-hidden="true"
          />
        </button>
      </div>
    </form>
  );
}
