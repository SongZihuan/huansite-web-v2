export function Guide(props: {
  title: string;
  items: readonly { href: string; title: string; summary: string }[];
}) {
  return (
    <section aria-labelledby="guide-title">
      <h2 id="guide-title">{props.title}</h2>
      <ul className="guide">
        {props.items.map((item) => (
          <li key={item.href}>
            <a href={item.href}>{item.title}</a>
            <p>{item.summary}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}
