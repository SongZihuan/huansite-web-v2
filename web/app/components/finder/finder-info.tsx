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

const INFO_DETAILS_ID = 'finder-info-details';

export function FinderInfo(props: {
  item: CatalogItem | null;
  collapsible?: boolean;
  expanded?: boolean;
  onToggle?: () => void;
}) {
  const { item } = props;
  if (!item) return null;
  const collapsible = Boolean(props.collapsible);
  const expanded = collapsible ? Boolean(props.expanded) : true;
  const sectionClass = collapsible
    ? expanded
      ? 'finder-info finder-info--collapsible'
      : 'finder-info finder-info--collapsible finder-info--collapsed'
    : 'finder-info';

  return (
    <section
      className={sectionClass}
      aria-labelledby="finder-info-title"
      aria-live="polite"
    >
      {collapsible ? null : (
        <p className="finder-info-kicker">{text.infoLabel}</p>
      )}
      <div className="finder-info-bar">
        <div className="finder-info-head">
          <span
            className={`finder-icon finder-icon--${item.kind}`}
            aria-hidden="true"
          />
          <h2 id="finder-info-title">{item.name}</h2>
        </div>
        {collapsible ? (
          <button
            type="button"
            className="finder-info-toggle"
            aria-expanded={expanded}
            aria-controls={INFO_DETAILS_ID}
            onClick={props.onToggle}
          >
            <span>{expanded ? text.collapseInfo : text.expandInfo}</span>
            <span className="finder-info-chevron" aria-hidden="true" />
          </button>
        ) : null}
      </div>
      <div
        id={INFO_DETAILS_ID}
        className="finder-info-details"
        hidden={!expanded}
      >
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
      </div>
    </section>
  );
}
