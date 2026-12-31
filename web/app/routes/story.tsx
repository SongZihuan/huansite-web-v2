/**
 * 3D 单页体验的布局路由：/office、/office/floor、/office/chat、/office/projects、
 * /office/writing/:slug 共用这一层。
 * 3D 场景（StoryExperience）只在这里挂载一次，切换地址时不重新挂载；场景阶段由地址决定，
 * 浏览器前进后退即可同步场景。委托信、业务简介卡、咖啡机、彩蛋提示和镜头切换开关也在这一层；
 * 对话、项目和文章面板由子路由渲染。
 */
import {
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { Outlet, useLocation, useNavigate } from 'react-router';
import { SiteChrome } from '#/components/layout/site-chrome.tsx';
import { StoryHud, StoryToast } from '#/components/story-hud/story-hud.tsx';
import { resolveStoryPanelLayerClass } from '#/components/story-hud/story-panel.tsx';
import {
  type StaticLink,
  StoryStatic,
} from '#/components/story-hud/story-static.tsx';
import {
  getDiscoverableIds,
  type StoryControlMode,
  StoryExperience,
  type StoryInteractTarget,
  type StoryLayerPhase,
  type StoryStage,
} from '#/components/story-scene/index.ts';
import { officeBusinesses as businesses } from '#/lib/businesses.ts';
import type { RouteSurfaceHandle } from '#/lib/document-surface.ts';
import { localeFromPathname } from '#/lib/locale.ts';
import { officePostPath, type PostSummary } from '#/lib/post-model.ts';
import { postSummaries } from '#/lib/posts.ts';
import {
  addDiscovered,
  CONTROL_MODE_STORAGE_KEY,
  DISCOVERED_STORAGE_KEY,
  parseControlMode,
  parseDiscovered,
  serializeDiscovered,
} from '#/lib/story-progress.ts';
import {
  pathForStage,
  stageForPath,
  trimSlash,
  withOfficeLocale,
  writingSlug,
} from '#/lib/story-route.ts';
import type { Route } from './+types/story';
import type { ChatSession } from './chat-session.ts';
import { useChatSession } from './chat-session.ts';
import { text } from './office-text.ts';
import {
  trackOffice,
  useDialogAnalytics,
  useStoryAnalytics,
} from './story-analytics.ts';
import type { StoryOutletContext } from './story-context.ts';
import type { DialogTarget } from './story-dialogs.tsx';

const LazyStoryDialogs = lazy(() => import('./story-dialogs.tsx'));

const discoverableIds: readonly string[] = getDiscoverableIds(businesses);

export const handle: RouteSurfaceHandle = { surface: 'office' };

export function loader() {
  return { postSummaries };
}

function buildStaticLinks(
  posts: readonly PostSummary[],
  currentPath: string,
): StaticLink[] {
  return [
    {
      href: withOfficeLocale('/', currentPath),
      label: text.staticSiteHome,
      summary: text.staticSiteHomeSummary,
    },
    {
      href: withOfficeLocale('/office/floor', currentPath),
      label: text.staticOffice,
      summary: text.staticOfficeSummary,
    },
    {
      href: withOfficeLocale('/office/chat', currentPath),
      label: text.staticChat,
      summary: text.staticChatSummary,
    },
    {
      href: withOfficeLocale('/office/projects', currentPath),
      label: text.staticProjects,
      summary: text.staticProjectsSummary,
    },
    ...posts.map((post) => ({
      href: withOfficeLocale(officePostPath(post), currentPath),
      label: post.title,
      summary: post.description,
    })),
  ];
}

function isDialogTarget(target: StoryInteractTarget): target is DialogTarget {
  return (
    target === 'letter' || target === 'coffee' || target.startsWith('business:')
  );
}

function readStorage(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeStorage(key: string, value: string | null): void {
  try {
    if (value === null) window.localStorage.removeItem(key);
    else window.localStorage.setItem(key, value);
  } catch {
    // 隐私模式等不可写时只在本次浏览里生效。
  }
}

/** 后台记录已发现的可交互物到 localStorage（界面不展示计数徽章）。 */
function useDiscovered(): (id: string) => void {
  const foundRef = useRef<readonly string[]>([]);
  useEffect(() => {
    foundRef.current = parseDiscovered(
      readStorage(DISCOVERED_STORAGE_KEY),
      discoverableIds,
    );
  }, []);
  return useCallback((id: string) => {
    const base = foundRef.current;
    const next = addDiscovered(base, id, discoverableIds);
    if (next !== base) {
      foundRef.current = next;
      writeStorage(DISCOVERED_STORAGE_KEY, serializeDiscovered(next));
    }
  }, []);
}

/** 访客手动选的操控模式；null 表示按设备档位自动决定。 */
function useControlModePreference() {
  const [preference, setPreference] = useState<StoryControlMode | null>(null);
  useEffect(() => {
    setPreference(parseControlMode(readStorage(CONTROL_MODE_STORAGE_KEY)));
  }, []);
  const choose = useCallback((mode: StoryControlMode) => {
    setPreference(mode);
    writeStorage(CONTROL_MODE_STORAGE_KEY, mode);
  }, []);
  return { preference, choose };
}

function isPlainClick(event: MouseEvent): boolean {
  if (event.defaultPrevented || event.button !== 0) return false;
  return !(event.metaKey || event.ctrlKey || event.shiftKey || event.altKey);
}

/** 链接留在 3D 体验内时返回目标路径；新窗口、下载、外站、官网地址和同页锚点返回 null。 */
function inPlacePath(
  anchor: HTMLAnchorElement,
  knownPostSlugs: ReadonlySet<string>,
): string | null {
  if (anchor.hasAttribute('download')) return null;
  if (anchor.target && anchor.target !== '_self') return null;
  const url = new URL(anchor.href, window.location.href);
  if (url.origin !== window.location.origin) return null;
  if (stageForPath(url.pathname, knownPostSlugs) === null) return null;
  if (url.pathname === window.location.pathname && url.hash) return null;
  return trimSlash(url.pathname);
}

/** 3D 体验内的站内链接改走 history，不刷新页面也不卸载 Canvas。 */
function useInPlaceLinks(
  go: (path: string) => void,
  knownPostSlugs: ReadonlySet<string>,
) {
  useEffect(() => {
    const onClick = (event: MouseEvent) => {
      if (!isPlainClick(event)) return;
      const anchor = (event.target as Element | null)?.closest?.('a');
      const path = anchor ? inPlacePath(anchor, knownPostSlugs) : null;
      if (path === null) return;
      event.preventDefault();
      go(path);
    };
    document.addEventListener('click', onClick);
    return () => document.removeEventListener('click', onClick);
  }, [go, knownPostSlugs]);
}

function useToast() {
  const [message, setMessage] = useState<string | null>(null);
  useEffect(() => {
    if (!message) return;
    const id = window.setTimeout(() => setMessage(null), 4200);
    return () => window.clearTimeout(id);
  }, [message]);
  return { message, show: setMessage };
}

export default function StoryLayout({ loaderData }: Route.ComponentProps) {
  const location = useLocation();
  const navigate = useNavigate();
  const pathname = trimSlash(location.pathname);

  const knownPostSlugs = useMemo(
    () => new Set(loaderData.postSummaries.map((post) => post.slug)),
    [loaderData.postSummaries],
  );
  const locale = localeFromPathname(pathname);
  const staticLinks = useMemo(
    () => buildStaticLinks(loaderData.postSummaries, pathname),
    [loaderData.postSummaries, pathname],
  );

  const stage: StoryStage =
    stageForPath(pathname, knownPostSlugs) ??
    (writingSlug(pathname) ? 'chat' : 'desk');

  const pathRef = useRef(pathname);
  pathRef.current = pathname;

  // 页面直接加载时不抢占焦点；用户在 3D 体验内主动导航打开面板时才移动焦点。
  const [panelAutoFocus, setPanelAutoFocus] = useState(false);

  const go = useCallback(
    (path: string) => {
      if (path !== pathRef.current) {
        setPanelAutoFocus(true);
        navigate(path);
      }
    },
    [navigate],
  );
  useInPlaceLinks(go, knownPostSlugs);

  const [layerPhase, setLayerPhase] = useState<StoryLayerPhase>('loading');
  const isStatic = layerPhase === 'fallback';
  const [instantCamera, setInstantCamera] = useState(false);
  const [projectsMonitorInteractive, setProjectsMonitorInteractive] =
    useState(false);
  const projectsScreenRef = useRef<HTMLElement | null>(null);
  const [projectsScreenSignal, setProjectsScreenSignal] = useState(0);
  const registerProjectsScreen = useCallback((node: HTMLElement | null) => {
    projectsScreenRef.current = node;
    if (!node) {
      setProjectsMonitorInteractive(false);
      return;
    }
    setProjectsScreenSignal((n) => n + 1);
  }, []);
  const projectsCloseRef = useRef<(() => void) | null>(null);
  const registerProjectsClose = useCallback((close: (() => void) | null) => {
    projectsCloseRef.current = close;
  }, []);

  const chat: ChatSession = useChatSession();
  const outlet: StoryOutletContext = {
    chat,
    go,
    panelAutoFocus,
    postSummaries: loaderData.postSummaries,
    layerPhase,
    isStatic,
    projectsMonitorInteractive,
    instantCamera,
    registerProjectsScreen,
    registerProjectsClose,
  };

  const [dialog, setDialog] = useState<DialogTarget | null>(null);
  const toast = useToast();
  const discover = useDiscovered();
  const mode = useControlModePreference();
  const [resolvedMode, setResolvedMode] = useState<StoryControlMode>('free');

  // 换场景时关掉上一场景的浮层；进入前台或项目电脑也算发现。
  useEffect(() => {
    setDialog(null);
    if (stage === 'chat') discover('frontdesk');
    if (stage === 'projects') discover('computer');
  }, [stage, discover]);

  const handleStageRequest = useCallback(
    (next: StoryStage) => {
      // 文章里按 Esc 先回到对话；项目页退回大厅与关闭按钮共用同一关闭路径（淡出或直达）。
      if (next === 'office' && writingSlug(pathRef.current)) {
        go(withOfficeLocale('/office/chat', pathRef.current));
      } else if (
        next === 'office' &&
        pathRef.current ===
          withOfficeLocale('/office/projects', pathRef.current) &&
        projectsCloseRef.current
      ) {
        projectsCloseRef.current();
      } else {
        go(pathForStage(next, pathRef.current));
      }
    },
    [go],
  );

  useStoryAnalytics({
    stageLabel: writingSlug(pathname) ? 'writing' : stage,
    layerPhase,
    controlMode: resolvedMode,
    instantCamera,
  });
  useDialogAnalytics(dialog);

  const handleCameraPresetChange = useCallback(
    (preset: string, from: string) =>
      trackOffice('office_camera_preset_changed', {
        preset,
        from_preset: from,
      }),
    [],
  );

  const handleInteract = useCallback(
    (target: StoryInteractTarget) => {
      trackOffice('office_object_interacted', { target });
      discover(target);
      if (isDialogTarget(target)) {
        setDialog(target);
        return;
      }
      if (target.startsWith('easter:')) {
        toast.show(text.easter[target as keyof typeof text.easter] ?? null);
      }
    },
    [discover, toast.show],
  );

  const fallback = (
    <StoryStatic
      letterTitle={text.letterTitle}
      letter={text.letter}
      businessesTitle={text.staticBusinessesTitle}
      businesses={businesses}
      visitLabel={text.businessVisit}
      linksTitle={text.staticLinksTitle}
      links={staticLinks}
    />
  );

  const shellClass = `story-shell story-shell--${layerPhase} story-shell--${stage}`;
  const panelLayerClass = resolveStoryPanelLayerClass(layerPhase);

  return (
    <SiteChrome currentPath={pathname} variant="world">
      <div className={shellClass}>
        <div className={panelLayerClass}>
          <Outlet context={outlet} />
        </div>
        <StoryExperience
          stage={stage}
          locale={locale}
          businesses={businesses}
          onStageRequest={handleStageRequest}
          onInteract={handleInteract}
          focus={dialog?.startsWith('business:') ? dialog : null}
          controlMode={mode.preference ?? undefined}
          onControlModeChange={setResolvedMode}
          onCameraPresetChange={handleCameraPresetChange}
          onPhaseChange={setLayerPhase}
          onInstantCameraChange={setInstantCamera}
          projectsScreenRef={projectsScreenRef}
          projectsScreenSignal={projectsScreenSignal}
          onProjectsMonitorInteractiveChange={setProjectsMonitorInteractive}
          fallback={fallback}
        />
        <StoryHud
          currentPath={pathname}
          overviewCamera={resolvedMode === 'fixed'}
          showModeToggle={layerPhase === 'live' && stage === 'office'}
          onToggleMode={() => {
            const next = resolvedMode === 'fixed' ? 'free' : 'fixed';
            trackOffice('office_control_mode_changed', { to_mode: next });
            mode.choose(next);
          }}
        />
        <StoryToast message={toast.message} />
        {dialog ? (
          <Suspense fallback={null}>
            <LazyStoryDialogs
              target={dialog}
              locale={locale}
              onClose={() => setDialog(null)}
            />
          </Suspense>
        ) : null}
      </div>
    </SiteChrome>
  );
}
