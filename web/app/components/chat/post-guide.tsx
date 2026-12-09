/** 精选文章入口。只显示标题，条目外观与建议问题一致。 */
export function PostGuide(props: {
  title: string;
  items: readonly { href: string; title: string }[];
}) {
  if (props.items.length === 0) return null;
  return (
    <ul className="chat-suggestions" aria-label={props.title}>
      {props.items.map((item) => (
        <li key={item.href}>
          <a className="chat-suggestion" href={item.href}>
            {item.title}
          </a>
        </li>
      ))}
    </ul>
  );
}
