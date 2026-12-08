import {
  type CatalogItem,
  formatDate,
  languageSlug,
} from '#/lib/catalog-utils.ts';
import { text } from './text.ts';

export function LanguageDot(props: { language: string | null }) {
  return (
    <span
      className={`lang-dot lang-dot--${languageSlug(props.language)}`}
      aria-hidden="true"
    />
  );
}

/** 语言色点、星标和最近一次代码提交。业务项显示分类。 */
export function ProjectMeta(props: { item: CatalogItem }) {
  const { item } = props;
  if (item.kind === 'business') {
    return (
      <span className="project-meta">
        <span className="project-meta-tag">{item.category}</span>
      </span>
    );
  }
  const committed = formatDate(item.committedAt);
  return (
    <span className="project-meta">
      {item.language ? (
        <span className="project-meta-lang">
          <LanguageDot language={item.language} />
          {item.language}
        </span>
      ) : null}
      {item.stars !== null ? (
        <span className="project-meta-stars">
          <span aria-hidden="true">★</span>
          <span className="sr-only">{text.starsLabel}</span>
          {item.stars}
        </span>
      ) : null}
      {committed ? (
        <span className="project-meta-date">
          <span className="sr-only">{text.committedLabel}</span>
          <time dateTime={committed}>{committed}</time>
        </span>
      ) : null}
    </span>
  );
}
