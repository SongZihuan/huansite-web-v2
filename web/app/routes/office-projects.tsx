import { useCallback, useEffect, useRef, useState } from 'react';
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
import { pageMeta } from '#/lib/meta.ts';
import { isMonitorPanelHidden } from '#/lib/monitor-screen.ts';
import { staticPageByPath } from '#/lib/site-meta.ts';
import config from '#config';
import type { Route } from './+types/office-projects';
import { useStoryContext } from './story-context.ts';
import { text } from './text.ts';

const page = staticPageByPath('/office/projects');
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

export const meta = () =>
  pageMeta({
    title: page?.title ?? `${text.projectsTitle} - ${config.site.name}`,
    description: page?.description ?? '',
    path: '/office/projects',
    canonicalPath: page?.canonicalPath ?? '/projects',
    image: page?.ogImage,
    imageAlt: page?.ogImageAlt,
  });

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

  const handleToggleInfo = useCallback(() => {
    setInfoState((prev) => toggleFinderInfoExpanded(prev));
  }, []);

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
      go('/office/floor');
      return;
    }
    registerProjectsScreen(null);
    setClosing(true);
    closeTimerRef.current = window.setTimeout(() => {
      closeTimerRef.current = null;
      go('/office/floor');
    }, CLOSE_FADE_MS);
  }, [go, isStatic, instantCamera, registerProjectsScreen]);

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
        infoExpanded={resolveFinderInfoExpanded(infoState, enhanced)}
        onFilter={setFilter}
        onSelect={setSelectedId}
        onView={setView}
        onToggleInfo={handleToggleInfo}
      />
    </StoryPanel>
  );
}
