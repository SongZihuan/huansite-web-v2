/**
 * 3D 单页体验的布局路由：/office、/office/floor、/office/chat、/office/projects、
 * /office/writing/:slug 共用这一层。
 * 3D 场景（StoryExperience）只在这里挂载一次，切换地址时不重新挂载；场景阶段由地址决定，
 * 浏览器前进后退即可同步场景。委托信、业务简介卡、咖啡机、彩蛋提示、「已发现」计数和
 * 固定镜头开关也在这一层；对话、项目和文章面板由子路由渲染。
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { Outlet, useLocation, useNavigate } from 'react-router';
import { SiteChrome } from '#/components/layout/site-chrome.tsx';
import {
  BusinessCard,
  CoffeeMachine,
  LetterBody,
  type StaticLink,
  StoryDialog,
  StoryHud,
  StoryStatic,
  StoryToast,
} from '#/components/story-hud/index.ts';
import {
  getDiscoverableIds,
  type StoryControlMode,
  StoryExperience,
  type StoryInteractTarget,
  type StoryStage,
} from '#/components/story-scene/index.ts';
import { businessById, businesses } from '#/lib/businesses.ts';
import { githubData } from '#/lib/catalog.ts';
import { officePostPath, posts } from '#/lib/posts.ts';
import { xFollowers } from '#/lib/social.ts';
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
  writingSlug,
} from '#/lib/story-route.ts';
import type { ChatSession } from './chat-session.ts';
import { useChatSession } from './chat-session.ts';
import type { StoryOutletContext } from './story-context.ts';
import { text } from './text.ts';

const discoverableIds: readonly string[] = getDiscoverableIds(businesses);

const staticLinks: readonly StaticLink[] = [
  {
    href: '/',
    label: text.staticSiteHome,
    summary: text.staticSiteHomeSummary,
  },
  {
    href: '/office/floor',
    label: text.staticOffice,
    summary: text.staticOfficeSummary,
  },
  {
    href: '/office/chat',
    label: text.staticChat,
    summary: text.staticChatSummary,
  },
  {
    href: '/office/projects',
    label: text.staticProjects,
    summary: text.staticProjectsSummary,
  },
  ...posts.map((post) => ({
    href: officePostPath(post),
    label: post.title,
    summary: post.description,
  })),
];

type DialogTarget = 'letter' | 'coffee' | `business:${string}`;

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

/** 已发现的可交互物，存 localStorage。水合前为 null，不渲染计数。 */
function useDiscovered() {
  const [found, setFound] = useState<readonly string[] | null>(null);
  useEffect(() => {
    setFound(
      parseDiscovered(readStorage(DISCOVERED_STORAGE_KEY), discoverableIds),
    );
  }, []);
  const discover = useCallback((id: string) => {
    setFound((current) => {
      const base = current ?? [];
      const next = addDiscovered(base, id, discoverableIds);
      if (next !== base) {
        writeStorage(DISCOVERED_STORAGE_KEY, serializeDiscovered(next));
      }
      return next;
    });
  }, []);
  return { found, discover };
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
function inPlacePath(anchor: HTMLAnchorElement): string | null {
  if (anchor.hasAttribute('download')) return null;
  if (anchor.target && anchor.target !== '_self') return null;
  const url = new URL(anchor.href, window.location.href);
  if (url.origin !== window.location.origin) return null;
  if (stageForPath(url.pathname) === null) return null;
  if (url.pathname === window.location.pathname && url.hash) return null;
  return trimSlash(url.pathname);
}

/** 3D 体验内的站内链接改走 history，不刷新页面也不卸载 Canvas。 */
function useInPlaceLinks(go: (path: string) => void) {
  useEffect(() => {
    const onClick = (event: MouseEvent) => {
      if (!isPlainClick(event)) return;
      const anchor = (event.target as Element | null)?.closest?.('a');
      const path = anchor ? inPlacePath(anchor) : null;
      if (path === null) return;
      event.preventDefault();
      go(path);
    };
    document.addEventListener('click', onClick);
    return () => document.removeEventListener('click', onClick);
  }, [go]);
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

function StoryDialogs(props: {
  target: DialogTarget | null;
  onClose: () => void;
}) {
  if (props.target === 'letter') {
    return (
      <StoryDialog
        id="story-letter"
        tone="paper"
        kicker={text.letterKicker}
        title={text.letterTitle}
        onClose={props.onClose}
      >
        <LetterBody body={text.letter} />
      </StoryDialog>
    );
  }
  if (props.target === 'coffee') {
    return (
      <StoryDialog
        id="story-coffee"
        kicker={text.coffeeKicker}
        title={text.coffeeTitle}
        onClose={props.onClose}
      >
        <CoffeeMachine
          pourLabel={text.coffeePour}
          lines={text.coffeeLines}
          countLabel={(cups) =>
            `${text.coffeeCountPrefix} ${cups} ${text.coffeeCountSuffix}`
          }
        />
      </StoryDialog>
    );
  }
  const business = props.target
    ? businessById(props.target.slice('business:'.length))
    : undefined;
  if (!business) return null;
  return (
    <StoryDialog
      id="story-business"
      kicker={text.businessKicker}
      title={business.name}
      onClose={props.onClose}
    >
      <BusinessCard
        name={business.name}
        role={business.role}
        description={business.description}
        url={business.url}
        linkLabel={text.businessVisit}
      />
    </StoryDialog>
  );
}

export default function StoryLayout() {
  const location = useLocation();
  const navigate = useNavigate();
  const pathname = trimSlash(location.pathname);
  const stage: StoryStage =
    stageForPath(pathname) ?? (writingSlug(pathname) ? 'chat' : 'desk');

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
  useInPlaceLinks(go);

  const chat: ChatSession = useChatSession();
  const outlet: StoryOutletContext = { chat, go, panelAutoFocus };

  const [isStatic, setStatic] = useState(true);
  const [dialog, setDialog] = useState<DialogTarget | null>(null);
  const toast = useToast();
  const { found, discover } = useDiscovered();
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
      // 文章里按 Esc 先回到对话。
      if (next === 'office' && writingSlug(pathRef.current)) {
        go('/office/chat');
      } else {
        go(pathForStage(next));
      }
    },
    [go],
  );

  const handleInteract = useCallback(
    (target: StoryInteractTarget) => {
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

  const shellClass = isStatic
    ? 'story-shell story-shell--static'
    : `story-shell story-shell--live story-shell--${stage}`;

  return (
    <SiteChrome currentPath={pathname} variant="world">
      <div className={shellClass}>
        <Outlet context={outlet} />
        <StoryExperience
          stage={stage}
          businesses={businesses}
          contributions={githubData.contributions}
          xFollowers={xFollowers}
          onStageRequest={handleStageRequest}
          onInteract={handleInteract}
          focus={dialog?.startsWith('business:') ? dialog : null}
          controlMode={mode.preference ?? undefined}
          onControlModeChange={setResolvedMode}
          onFallbackChange={setStatic}
          fallback={fallback}
        />
        {!isStatic && found ? (
          <StoryHud
            found={found.length}
            total={discoverableIds.length}
            fixedCamera={resolvedMode === 'fixed'}
            showModeToggle={stage === 'office'}
            onToggleMode={() =>
              mode.choose(resolvedMode === 'fixed' ? 'free' : 'fixed')
            }
          />
        ) : null}
        <StoryToast message={toast.message} />
        <StoryDialogs target={dialog} onClose={() => setDialog(null)} />
      </div>
    </SiteChrome>
  );
}
