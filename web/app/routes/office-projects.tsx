import { useCallback, useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router';
import {
  createFinderInfoState,
  FINDER_COMPACT_MAX_WIDTH,
  FINDER_SHORT_MAX_HEIGHT,
  type FinderInfoState,
  type FinderView,
  FinderWindow,
  resolveFinderInfoExpanded,
  syncFinderInfoViewport,
  toggleFinderInfoExpanded,
} from '#/components/finder/index.ts';
import { StoryPanel } from '#/components/story-hud/story-panel.tsx';
import { catalog } from '#/lib/catalog.ts';
import type { CatalogFilter } from '#/lib/catalog-utils.ts';
import { localeFromPathname } from '#/lib/locale.ts';
import { isMonitorPanelHidden } from '#/lib/monitor-screen.ts';
import { withOfficeLocale } from '#/lib/story-route.ts';
import type { Route } from './+types/office-projects';
import { officeStaticMeta } from './office-meta.ts';
import { text } from './office-text.ts';
import { trackOffice } from './story-analytics.ts';
import { useStoryContext } from './story-context.ts';

const CLOSE_FADE_MS = 150;

function clearMonitorInlineStyle(node: HTMLElement | null): void {
  if (!node) return;
  node.style.left = '';
  node.style.top = '';
  node.style.width = '';
  node.style.height = '';
  node.style.opacity = '';
  node.style.transform = '';
  node.style.pointerEvents = '';
  delete node.dataset.monitorReady;
  delete node.dataset.croppedX;
}

export function loader() {
  return { catalog };
}

export function meta({ location }: Route.MetaArgs) {
  return officeStaticMeta(location.pathname);
}

/** 3D 办公室前台旁的项目电脑：访达窗口嵌入 3D 显示器屏幕，静态降级时回退为常规面板。关闭回到办公室大厅。 */
export default function OfficeProjects({ loaderData }: Route.ComponentProps) {
  const {
    go,
    panelAutoFocus,
    layerPhase,
    isStatic,
    projectsMonitorInteractive,
    instantCamera,
    registerProjectsScreen,
    registerProjectsClose,
  } = useStoryContext();
  const pathname = useLocation().pathname;
  const [filter, setFilter] = useState<CatalogFilter>('all');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [view, setView] = useState<FinderView>('icons');
  const [enhanced, setEnhanced] = useState(false);
  const [infoState, setInfoState] = useState<FinderInfoState>(() =>
    createFinderInfoState(false),
  );
  const [closing, setClosing] = useState(false);
  const panelNodeRef = useRef<HTMLElement | null>(null);
  const closeTimerRef = useRef<number | null>(null);

  useEffect(() => {
    setEnhanced(true);
    const syncViewport = () => {
      setInfoState((prev) =>
        syncFinderInfoViewport(prev, window.innerWidth, window.innerHeight),
      );
    };
    syncViewport();
    const queries = [
      window.matchMedia?.(`(max-width: ${FINDER_COMPACT_MAX_WIDTH}px)`),
      window.matchMedia?.(`(max-height: ${FINDER_SHORT_MAX_HEIGHT}px)`),
    ].filter((query) => Boolean(query));
    for (const query of queries) query.addEventListener('change', syncViewport);
    return () => {
      for (const query of queries)
        query.removeEventListener('change', syncViewport);
    };
  }, []);

  const infoExpanded = resolveFinderInfoExpanded(infoState, enhanced);

  const handleToggleInfo = useCallback(() => {
    trackOffice('office_finder_info_toggled', { expanded: !infoExpanded });
    setInfoState((prev) => toggleFinderInfoExpanded(prev));
  }, [infoExpanded]);

  const handleFilter = useCallback((next: CatalogFilter) => {
    trackOffice('office_finder_filter_changed', { filter: next });
    setFilter(next);
  }, []);

  const handleSelect = useCallback(
    (id: string) => {
      trackOffice('office_finder_project_selected', {
        project_id: id,
        view,
        filter,
      });
      setSelectedId(id);
    },
    [view, filter],
  );

  // 项目外链在新标签页打开：点击时按地址对出是哪个项目。
  useEffect(() => {
    const node = panelNodeRef.current;
    if (!node) return;
    const onClick = (event: MouseEvent) => {
      const anchor = (event.target as Element | null)?.closest?.('a');
      const href = anchor?.getAttribute('href');
      const item = href
        ? loaderData.catalog.find((entry) => entry.url === href)
        : undefined;
      if (item)
        trackOffice('office_finder_project_opened', { project_id: item.id });
    };
    node.addEventListener('click', onClick);
    return () => node.removeEventListener('click', onClick);
  }, [loaderData.catalog]);

  useEffect(() => {
    const node = panelNodeRef.current;
    if (isStatic) {
      clearMonitorInlineStyle(node);
      registerProjectsScreen(null);
      return;
    }
    registerProjectsScreen(node);
    return () => {
      registerProjectsScreen(null);
    };
  }, [isStatic, registerProjectsScreen]);

  useEffect(() => {
    return () => {
      if (closeTimerRef.current !== null) {
        window.clearTimeout(closeTimerRef.current);
        closeTimerRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    if (!closing) return;
    const node = panelNodeRef.current;
    if (!node) return;
    const id = window.requestAnimationFrame(() => {
      node.style.opacity = '0';
      node.style.pointerEvents = 'none';
    });
    return () => window.cancelAnimationFrame(id);
  }, [closing]);

  const handleClose = useCallback(() => {
    if (closeTimerRef.current !== null) return;
    if (isStatic || instantCamera) {
      go(withOfficeLocale('/office/floor', pathname));
      return;
    }
    registerProjectsScreen(null);
    setClosing(true);
    closeTimerRef.current = window.setTimeout(() => {
      closeTimerRef.current = null;
      go(withOfficeLocale('/office/floor', pathname));
    }, CLOSE_FADE_MS);
  }, [go, isStatic, instantCamera, pathname, registerProjectsScreen]);

  useEffect(() => {
    registerProjectsClose(handleClose);
    return () => registerProjectsClose(null);
  }, [registerProjectsClose, handleClose]);

  const monitorClass = isStatic
    ? undefined
    : closing
      ? 'story-panel--monitor story-panel--closing'
      : 'story-panel--monitor';
  const panelHidden = isMonitorPanelHidden({
    phase: layerPhase,
    monitorInteractive: projectsMonitorInteractive,
    closing,
  });

  return (
    <StoryPanel
      variant="projects"
      className={monitorClass}
      panelRef={panelNodeRef}
      labelledBy="finder-title"
      autoFocus={panelAutoFocus}
      hidden={panelHidden}
      locale={localeFromPathname(pathname)}
      onClose={handleClose}
    >
      <FinderWindow
        title={text.projectsTitle}
        titleId="finder-title"
        items={loaderData.catalog}
        filter={filter}
        selectedId={selectedId}
        view={view}
        enhanced={enhanced}
        infoCollapsible={enhanced && infoState.collapsible}
        infoExpanded={infoExpanded}
        onFilter={handleFilter}
        onSelect={handleSelect}
        onView={setView}
        onToggleInfo={handleToggleInfo}
      />
    </StoryPanel>
  );
}
