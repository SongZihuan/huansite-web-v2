/** 精选长文入口。标题由调用方传入，每项是链接加一句摘要。 */
export function PostGuide(props: {
  title: string;
  items: readonly { href: string; title: string; summary: string }[];
}) {
  return (
    <section className="post-guide" aria-labelledby="post-guide-title">
      <h2 id="post-guide-title" className="post-guide-title">
        {props.title}
      </h2>
      <ul className="post-guide-list">
        {props.items.map((item) => (
          <li key={item.href} className="post-guide-card">
            <a href={item.href}>{item.title}</a>
            <p>{item.summary}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}
