export function Guide(props: {
  title: string;
  items: readonly { href: string; title: string; summary: string }[];
}) {
  return (
    <section className="toy-panel" aria-labelledby="guide-title">
      <h2 id="guide-title">{props.title}</h2>
      <ul className="guide">
        {props.items.map((item) => (
          <li key={item.href}>
            <div className="guide-card">
              <a href={item.href}>{item.title}</a>
              <p>{item.summary}</p>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
