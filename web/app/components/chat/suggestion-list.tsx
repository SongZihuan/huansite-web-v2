import { text } from './text.ts';

/** 建议问题。点一下就发出去。byKeyboard 表示是用键盘触发的。 */
export function SuggestionList(props: {
  items: readonly string[];
  disabled: boolean;
  onPick: (question: string, byKeyboard: boolean) => void;
}) {
  return (
    <ul className="chat-suggestions" aria-label={text.suggestions}>
      {props.items.map((item) => (
        <li key={item}>
          <button
            type="button"
            className="chat-suggestion"
            disabled={props.disabled}
            onClick={(event) => props.onPick(item, event.detail === 0)}
          >
            {item}
          </button>
        </li>
      ))}
    </ul>
  );
}
