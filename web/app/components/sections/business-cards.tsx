import type { Business } from '#/lib/businesses.ts';

/** 首页业务卡片，外链到各自子域。 */
export function BusinessCards(props: {
  title: string;
  linkLabel: string;
  items: readonly Business[];
}) {
  return (
    <section className="toy-panel" aria-labelledby="business-title">
      <div className="section-head">
        <h2 id="business-title">{props.title}</h2>
      </div>
      <ul className="card-grid card-grid--two">
        {props.items.map((item) => (
          <li
            key={item.id}
            className={`toy-card toy-card--business toy-card--${item.accent}`}
          >
            <span className="toy-card-kicker">{item.role}</span>
            <h3>{item.name}</h3>
            <p>{item.tagline}</p>
            <a
              className="toy-cta-link"
              href={item.url}
              target="_blank"
              rel="noopener noreferrer"
            >
              <span>{props.linkLabel}</span>
              <span className="sr-only">{item.name}</span>
              <span aria-hidden="true">↗</span>
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}
