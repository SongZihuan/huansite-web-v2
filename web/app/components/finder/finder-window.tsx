import {
  type CatalogFilter,
  type CatalogItem,
  catalogLanguages,
  filterCatalog,
  selectedItem,
} from '#/lib/catalog.ts';
import { FinderInfo } from './finder-info.tsx';
import { FinderItems, type FinderView } from './finder-items.tsx';
import {
  type FinderGroup,
  FinderSidebar,
  filterLabel,
} from './finder-sidebar.tsx';
import { text } from './text.ts';

function ViewToggle(props: {
  view: FinderView;
  onView: (view: FinderView) => void;
}) {
  const options: { view: FinderView; label: string }[] = [
    { view: 'icons', label: text.viewIcons },
    { view: 'list', label: text.viewList },
  ];
  return (
    <fieldset className="finder-view-toggle">
      <legend className="sr-only">{text.viewLabel}</legend>
      {options.map((option) => (
        <button
          key={option.view}
          type="button"
          className="finder-view-btn"
          aria-pressed={props.view === option.view}
          onClick={() => props.onView(option.view)}
        >
          <span
            className={`finder-view-glyph finder-view-glyph--${option.view}`}
            aria-hidden="true"
          />
          {option.label}
        </button>
      ))}
    </fieldset>
  );
}

function finderGroups(items: readonly CatalogItem[]): FinderGroup[] {
  const groups: { filter: CatalogFilter; label: string }[] = [
    { filter: 'all', label: text.all },
    { filter: 'business', label: text.business },
    { filter: 'open-source', label: text.openSource },
  ];
  return groups.map((group) => ({
    ...group,
    count: filterCatalog(items, group.filter).length,
  }));
}

/** items 是完整目录。筛选、选中回退和语言统计都在这里按 props 计算。 */
export function FinderWindow(props: {
  title: string;
  items: readonly CatalogItem[];
  filter: CatalogFilter;
  selectedId: string | null;
  view: FinderView;
  enhanced: boolean;
  onFilter: (filter: CatalogFilter) => void;
  onSelect: (id: string) => void;
  onView: (view: FinderView) => void;
}) {
  const visible = filterCatalog(props.items, props.filter);
  const selected = selectedItem(visible, props.selectedId);
  return (
    <div className="finder-window">
      <div className="finder-titlebar">
        <span className="finder-lights" aria-hidden="true">
          <span className="finder-light finder-light--red" />
          <span className="finder-light finder-light--yellow" />
          <span className="finder-light finder-light--green" />
        </span>
        <h1>{props.title}</h1>
      </div>
      <div className="finder-toolbar">
        <p className="finder-path" aria-live="polite">
          <span className="finder-path-name">{filterLabel(props.filter)}</span>
          <span className="finder-path-count">
            {visible.length}
            {text.itemsSuffix}
          </span>
        </p>
        <ViewToggle view={props.view} onView={props.onView} />
      </div>
      <div className="finder-body">
        <FinderSidebar
          groups={finderGroups(props.items)}
          languages={catalogLanguages(props.items)}
          filter={props.filter}
          onFilter={props.onFilter}
        />
        <FinderItems
          items={visible}
          selectedId={selected?.id ?? null}
          view={props.view}
          enhanced={props.enhanced}
          onSelect={props.onSelect}
        />
        <FinderInfo item={selected} />
      </div>
    </div>
  );
}

export type { FinderView };
