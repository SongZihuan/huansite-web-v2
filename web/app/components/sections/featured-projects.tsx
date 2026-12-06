import { LanguageDot, ProjectMeta } from '#/components/finder/index.ts';
import type { CatalogItem } from '#/lib/catalog.ts';

/** 首页精选项目卡片，带「查看全部」入口。 */
export function FeaturedProjects(props: {
  title: string;
  moreLabel: string;
  moreHref: string;
  items: readonly CatalogItem[];
}) {
  return (
    <section className="toy-panel" aria-labelledby="featured-title">
      <div className="section-head">
        <h2 id="featured-title">{props.title}</h2>
        <a className="toy-pill-link" href={props.moreHref}>
          {props.moreLabel}
          <span aria-hidden="true">→</span>
        </a>
      </div>
      <ul className="card-grid">
        {props.items.map((item) => (
          <li key={item.id} className="toy-card">
            <span className="toy-card-kicker">
              <LanguageDot language={item.language} />
              {item.category}
            </span>
            <a
              className="toy-card-title"
              href={item.url}
              target="_blank"
              rel="noopener noreferrer"
            >
              {item.name}
            </a>
            <p>{item.summary}</p>
            <ProjectMeta item={item} />
          </li>
        ))}
      </ul>
    </section>
  );
}
