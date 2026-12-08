import type { KeyboardEvent } from 'react';
import type { CatalogItem } from '#/lib/catalog-utils.ts';
import { ProjectMeta } from './project-meta.tsx';
import { text } from './text.ts';

export type FinderView = 'icons' | 'list';

const STEP_KEYS: Record<string, number> = {
  ArrowRight: 1,
  ArrowDown: 1,
  ArrowLeft: -1,
  ArrowUp: -1,
};

/** 方向键在项目按钮之间移动焦点。 */
function moveFocus(event: KeyboardEvent<HTMLUListElement>): void {
  const step = STEP_KEYS[event.key];
  if (!step) return;
  const buttons = [
    ...event.currentTarget.querySelectorAll<HTMLButtonElement>(
      '.finder-item-select',
    ),
  ];
  const index = buttons.indexOf(event.target as HTMLButtonElement);
  if (index < 0) return;
  const next = buttons[index + step];
  if (!next) return;
  event.preventDefault();
  next.focus();
}

function linkLabel(item: CatalogItem): string {
  return item.kind === 'business' ? text.openBusiness : text.openRepo;
}

function FinderItem(props: {
  item: CatalogItem;
  selected: boolean;
  showDetails: boolean;
  showLink: boolean;
  onSelect: (id: string) => void;
}) {
  const { item } = props;
  return (
    <li className="finder-item">
      <button
        type="button"
        className="finder-item-select"
        aria-pressed={props.selected}
        onClick={() => props.onSelect(item.id)}
      >
        <span
          className={`finder-icon finder-icon--${item.kind}`}
          aria-hidden="true"
        />
        <span className="finder-item-name">{item.name}</span>
      </button>
      <ProjectMeta item={item} />
      {props.showDetails ? (
        <p className="finder-item-desc">{item.description}</p>
      ) : null}
      {props.showLink ? (
        <a
          className="finder-item-link"
          href={item.url}
          target="_blank"
          rel="noopener noreferrer"
        >
          {props.showDetails ? linkLabel(item) : text.openShort}
          <span className="sr-only">{item.name}</span>
          <span aria-hidden="true"> ↗</span>
        </a>
      ) : null}
    </li>
  );
}

export function FinderItems(props: {
  items: readonly CatalogItem[];
  selectedId: string | null;
  view: FinderView;
  enhanced: boolean;
  onSelect: (id: string) => void;
}) {
  if (props.items.length === 0) {
    return <p className="finder-empty">{text.empty}</p>;
  }
  const list = props.view === 'list';
  return (
    <div className={list ? 'finder-items finder-items--list' : 'finder-items'}>
      {list ? (
        <div className="finder-list-head" aria-hidden="true">
          <span>{text.columnName}</span>
          <span>{text.columnLanguage}</span>
          <span>{text.columnStars}</span>
          <span>{text.columnCommitted}</span>
        </div>
      ) : null}
      <ul className="finder-grid" onKeyDown={moveFocus}>
        {props.items.map((item) => (
          <FinderItem
            key={item.id}
            item={item}
            selected={item.id === props.selectedId}
            showDetails={!props.enhanced}
            showLink={!props.enhanced || list}
            onSelect={props.onSelect}
          />
        ))}
      </ul>
    </div>
  );
}
