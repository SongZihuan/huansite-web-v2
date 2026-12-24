/**
 * 全站 PostHog 接线：共享懒加载客户端、SPA $pageview 上报、文档级关键链接点击监听，
 * 以及 SDK 就绪前整页跳转 / 离开页面的跨页补发与 beacon 兜底。
 * 只在浏览器 effect 中执行；非生产域名与预渲染环境不加载 SDK 也不上报。
 */
import config from '@huansite/config' with { type: 'json' };
import { useEffect } from 'react';
import { apiFetch } from '#/lib/api.ts';
import { businessCatalog } from '#/lib/business.ts';
import type { OfficeCaptureClient } from '#/lib/office-analytics.ts';
import {
  createBeaconTransport,
  createDistinctIdResolver,
  type StorageLike,
} from '#/lib/posthog-fallback.ts';
import {
  classifyLinkClick,
  createRetriableLoader,
  createSiteAnalytics,
  isSameOriginPageHref,
  type PageGroup,
  pageGroupFromPathname,
  type SiteAnalytics,
  scheduleIdleAfterLoad,
} from '#/lib/site-analytics.ts';

let siteInstance: SiteAnalytics | null = null;
let businessTargetsCache: ReadonlyMap<string, string> | null = null;

/** 全站与 /office 共享同一份懒加载 PostHog 客户端，成功结果复用、失败后允许重试。 */
export const loadSharedPosthogClient: () => Promise<OfficeCaptureClient> =
  createRetriableLoader(() =>
    import('#/lib/posthog-loader.ts').then(({ loadPosthogClient }) =>
      loadPosthogClient(config.site.posthogKey, window.location.origin),
    ),
  );

function safeStorage(getter: () => Storage): StorageLike | null {
  try {
    return getter();
  } catch {
    return null;
  }
}

function safeCookie(): string {
  try {
    return typeof document !== 'undefined' ? document.cookie : '';
  } catch {
    return '';
  }
}

function businessTargetsByHost(): ReadonlyMap<string, string> {
  if (!businessTargetsCache) {
    const map = new Map<string, string>();
    for (const item of businessCatalog) {
      try {
        map.set(new URL(item.url).hostname.toLowerCase(), item.id);
      } catch {
        // 忽略非法 URL。
      }
    }
    businessTargetsCache = map;
  }
  return businessTargetsCache;
}

function createBrowserAnalytics(): SiteAnalytics {
  if (typeof window === 'undefined') {
    return createSiteAnalytics({
      token: config.site.posthogKey,
      hostname: '',
      port: '',
      load: loadSharedPosthogClient,
      schedule: () => undefined,
    });
  }
  return createSiteAnalytics({
    token: config.site.posthogKey,
    hostname: window.location.hostname,
    port: window.location.port,
    load: loadSharedPosthogClient,
    schedule: (run) => scheduleIdleAfterLoad(window, document, run),
    storage: safeStorage(() => window.sessionStorage),
    beacon: createBeaconTransport(navigator, apiFetch),
    getDistinctId: createDistinctIdResolver(config.site.posthogKey, {
      localStorage: safeStorage(() => window.localStorage),
      getCookie: safeCookie,
    }),
  });
}

function siteAnalytics(): SiteAnalytics {
  if (!siteInstance) {
    siteInstance = createBrowserAnalytics();
  }
  return siteInstance;
}

const PLACEMENT_SELECTORS: readonly (readonly [string, string])[] = [
  ['.retro-hero-card', 'home_hero'],
  ['header.retro-header', 'header'],
  ['footer.retro-footer', 'footer'],
  ['.retro-dl', 'projects_card'],
  ['.retro-article', 'writing_inline'],
  ['.retro-bizlist', 'businesses'],
  ['#contact', 'contact'],
  ['#xiaoma', 'about_xiaoma'],
  ['.retro-nf-box', 'not_found'],
  ['a.story-corner-menu-link, a.story-corner-social-link', 'office_menu'],
  ['.finder-window', 'office_projects'],
  ['.chat-panel', 'office_chat'],
  ['dialog', 'office_business'],
];

function resolveClickPlacement(anchor: Element, fallback: PageGroup): string {
  const explicit = anchor
    .closest('[data-analytics-placement]')
    ?.getAttribute('data-analytics-placement');
  if (explicit) return explicit;
  for (const [selector, placement] of PLACEMENT_SELECTORS) {
    if (anchor.closest(selector)) return placement;
  }
  return fallback;
}

function isSameTabNavigation(anchor: Element, event: MouseEvent): boolean {
  if (event.defaultPrevented || event.button !== 0) return false;
  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
    return false;
  }
  if (anchor.hasAttribute('download')) return false;
  const target = anchor.getAttribute('target')?.trim().toLowerCase();
  return !target || target === '_self';
}

function dispatchMatchedClick(
  analytics: SiteAnalytics,
  matched: NonNullable<ReturnType<typeof classifyLinkClick>>,
  sameTab: boolean,
): void {
  if (matched.event === 'outbound_clicked') {
    analytics.track('outbound_clicked', matched.props);
    if (sameTab) analytics.flushBeacon();
    return;
  }
  if (matched.event === 'office_entry_clicked') {
    analytics.track('office_entry_clicked', matched.props);
  } else {
    analytics.track('locale_switched', matched.props);
  }
  if (sameTab) analytics.prepareSameOriginNavigation();
}

function trackAnchorClick(analytics: SiteAnalytics, event: MouseEvent): void {
  const anchor = (event.target as Element | null)?.closest?.('a');
  const href = anchor?.getAttribute('href');
  if (!anchor || !href) return;
  const currentPath = window.location.pathname;
  const sameTab = isSameTabNavigation(anchor, event);
  const matched = classifyLinkClick({
    href,
    origin: window.location.origin,
    currentPath,
    placement: resolveClickPlacement(
      anchor,
      pageGroupFromPathname(currentPath),
    ),
    isLangSwitch: Boolean(anchor.closest('.retro-lang')),
    explicitTarget: anchor.getAttribute('data-analytics-target'),
    businessTargetsByHost: businessTargetsByHost(),
  });
  if (matched) {
    dispatchMatchedClick(analytics, matched, sameTab);
    return;
  }
  if (
    sameTab &&
    isSameOriginPageHref(
      href,
      window.location.origin,
      currentPath,
      window.location.search,
    )
  ) {
    analytics.prepareSameOriginNavigation();
  }
}

/** 挂在 Root 中：空闲懒加载 PostHog、路由变化上报 $pageview、监听全站关键点击与离页兜底。 */
export function useSiteAnalytics(pathname: string, search: string): void {
  useEffect(() => {
    const analytics = siteAnalytics();
    if (!analytics.enabled) return;
    const cancelStart = analytics.start();
    const onClick = (event: MouseEvent) => trackAnchorClick(analytics, event);
    const onPageHide = () => analytics.handlePageHide();
    document.addEventListener('click', onClick);
    window.addEventListener('pagehide', onPageHide);
    return () => {
      cancelStart();
      document.removeEventListener('click', onClick);
      window.removeEventListener('pagehide', onPageHide);
    };
  }, []);

  useEffect(() => {
    siteAnalytics().trackPageview(pathname, search, window.location.origin);
  }, [pathname, search]);
}
