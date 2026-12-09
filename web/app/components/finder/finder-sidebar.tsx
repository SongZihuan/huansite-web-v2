import { useEffect, useRef, useState } from 'react';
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

function useOverflowFade(itemCount: number) {
  const ref = useRef<HTMLUListElement>(null);
  const [fade, setFade] = useState(false);

  useEffect(() => {
    const node = ref.current;
    if (!node || itemCount === 0) return;
    const update = () => {
      const overflow = node.scrollWidth - node.clientWidth > 8;
      const atEnd = node.scrollLeft + node.clientWidth >= node.scrollWidth - 8;
      setFade(overflow && !atEnd);
    };
    update();
    node.addEventListener('scroll', update, { passive: true });
    const observer = new ResizeObserver(update);
    observer.observe(node);
    return () => {
      node.removeEventListener('scroll', update);
      observer.disconnect();
    };
  }, [itemCount]);

  return { ref, fade };
}

export function FinderSidebar(props: {
  groups: readonly FinderGroup[];
  languages: readonly { language: string; count: number }[];
  filter: CatalogFilter;
  onFilter: (filter: CatalogFilter) => void;
}) {
  const languages = useOverflowFade(props.languages.length);
  return (
    <div className="finder-sidebar">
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
      {props.languages.length > 0 ? (
        <fieldset className="finder-side-group">
          <legend className="finder-side-label">{text.languagesLabel}</legend>
          <ul
            ref={languages.ref}
            className={
              languages.fade
                ? 'finder-side-list finder-side-list--fade'
                : 'finder-side-list'
            }
          >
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
