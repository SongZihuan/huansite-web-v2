import { type CatalogItem, formatDate } from '#/lib/catalog-utils.ts';
import { LanguageDot } from './project-meta.tsx';
import { text } from './text.ts';

function InfoFacts(props: { item: CatalogItem }) {
  const { item } = props;
  const committed = formatDate(item.committedAt);
  return (
    <dl className="finder-facts">
      <div>
        <dt>{text.category}</dt>
        <dd>{item.category}</dd>
      </div>
      {item.language ? (
        <div>
          <dt>{text.columnLanguage}</dt>
          <dd>
            <LanguageDot language={item.language} />
            {item.language}
          </dd>
        </div>
      ) : null}
      {item.stars !== null ? (
        <div>
          <dt>{text.starsLabel}</dt>
          <dd>{item.stars}</dd>
        </div>
      ) : null}
      {committed ? (
        <div>
          <dt>{text.committedLabel}</dt>
          <dd>
            <time dateTime={committed}>{committed}</time>
          </dd>
        </div>
      ) : null}
    </dl>
  );
}

export function FinderInfo(props: { item: CatalogItem | null }) {
  const { item } = props;
  if (!item) return null;
  return (
    <section
      className="finder-info"
      aria-labelledby="finder-info-title"
      aria-live="polite"
    >
      <p className="finder-info-kicker">{text.infoLabel}</p>
      <div className="finder-info-head">
        <span
          className={`finder-icon finder-icon--${item.kind}`}
          aria-hidden="true"
        />
        <h2 id="finder-info-title">{item.name}</h2>
      </div>
      <p className="finder-info-desc">{item.description}</p>
      <InfoFacts item={item} />
      <a
        className="cta-link"
        href={item.url}
        target="_blank"
        rel="noopener noreferrer"
      >
        <span>
          {item.kind === 'business' ? text.openBusiness : text.viewOnGitHub}
        </span>
        <span aria-hidden="true">↗</span>
      </a>
    </section>
  );
}
