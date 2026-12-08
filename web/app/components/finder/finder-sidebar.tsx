import type { CatalogFilter } from '#/lib/catalog-utils.ts';
import { LanguageDot } from './project-meta.tsx';
import { text } from './text.ts';

export type FinderGroup = {
  readonly filter: CatalogFilter;
  readonly label: string;
  readonly count: number;
};

export function filterLabel(filter: CatalogFilter): string {
  if (filter === 'all') return text.all;
  if (filter === 'business') return text.business;
  if (filter === 'open-source') return text.openSource;
  return filter.slice('lang:'.length);
}

function SidebarButton(props: {
  label: string;
  count: number;
  pressed: boolean;
  language?: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      className="finder-side-btn"
      aria-pressed={props.pressed}
      onClick={props.onClick}
    >
      {props.language ? <LanguageDot language={props.language} /> : null}
      <span className="finder-side-name">{props.label}</span>
      <span className="finder-side-count">{props.count}</span>
    </button>
  );
}

export function FinderSidebar(props: {
  groups: readonly FinderGroup[];
  languages: readonly { language: string; count: number }[];
  filter: CatalogFilter;
  onFilter: (filter: CatalogFilter) => void;
}) {
  return (
    <div className="finder-sidebar">
      <fieldset className="finder-side-group">
        <legend className="finder-side-label">{text.groupsLabel}</legend>
        <ul className="finder-side-list">
          {props.groups.map((group) => (
            <li key={group.filter}>
              <SidebarButton
                label={group.label}
                count={group.count}
                pressed={props.filter === group.filter}
                onClick={() => props.onFilter(group.filter)}
              />
            </li>
          ))}
        </ul>
      </fieldset>
      {props.languages.length > 0 ? (
        <fieldset className="finder-side-group">
          <legend className="finder-side-label">{text.languagesLabel}</legend>
          <ul className="finder-side-list">
            {props.languages.map((entry) => {
              const filter: CatalogFilter = `lang:${entry.language}`;
              return (
                <li key={entry.language}>
                  <SidebarButton
                    label={entry.language}
                    language={entry.language}
                    count={entry.count}
                    pressed={props.filter === filter}
                    onClick={() => props.onFilter(filter)}
                  />
                </li>
              );
            })}
          </ul>
        </fieldset>
      ) : null}
    </div>
  );
}
