import { text } from './text.ts';

/** 建议问题。点一下就发出去。 */
export function SuggestionList(props: {
  items: readonly string[];
  disabled: boolean;
  onPick: (question: string) => void;
}) {
  return (
    <ul className="chat-suggestions" aria-label={text.suggestions}>
      {props.items.map((item) => (
        <li key={item}>
          <button
            type="button"
            className="chat-suggestion"
            disabled={props.disabled}
            onClick={() => props.onPick(item)}
          >
            {item}
          </button>
        </li>
      ))}
    </ul>
  );
}
