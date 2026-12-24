/**
 * 全站 PostHog 接线：共享懒加载客户端、SPA $pageview 上报与文档级关键链接点击监听。
 * 只在浏览器 effect 中执行；非生产域名与预渲染环境不加载 SDK 也不上报。
 */
import config from '@huansite/config' with { type: 'json' };
import { useEffect } from 'react';
import { businessCatalog } from '#/lib/business.ts';
import type { OfficeCaptureClient } from '#/lib/office-analytics.ts';
import {
  classifyLinkClick,
  createSiteAnalytics,
  type PageGroup,
  pageGroupFromPathname,
  type SiteAnalytics,
  scheduleIdleAfterLoad,
} from '#/lib/site-analytics.ts';

let sharedClientPromise: Promise<OfficeCaptureClient> | null = null;
let siteInstance: SiteAnalytics | null = null;
let businessTargetsCache: ReadonlyMap<string, string> | null = null;

/** 全站与 /office 共享同一份懒加载 PostHog 客户端，保证 SDK 只初始化一次。 */
export function loadSharedPosthogClient(): Promise<OfficeCaptureClient> {
  if (!sharedClientPromise) {
    sharedClientPromise = import('#/lib/posthog-loader.ts').then(
      ({ loadPosthogClient }) =>
        loadPosthogClient(config.site.posthogKey, window.location.origin),
    );
  }
  return sharedClientPromise;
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

function siteAnalytics(): SiteAnalytics {
  if (!siteInstance) {
    const browser = typeof window !== 'undefined';
    siteInstance = createSiteAnalytics({
      token: config.site.posthogKey,
      hostname: browser ? window.location.hostname : '',
      port: browser ? window.location.port : '',
      load: loadSharedPosthogClient,
      schedule: (run) => scheduleIdleAfterLoad(window, document, run),
    });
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

function trackAnchorClick(analytics: SiteAnalytics, event: MouseEvent): void {
  const anchor = (event.target as Element | null)?.closest?.('a');
  const href = anchor?.getAttribute('href');
  if (!anchor || !href) return;
  const currentPath = window.location.pathname;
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
  if (!matched) return;
  if (matched.event === 'outbound_clicked') {
    analytics.track('outbound_clicked', matched.props);
  } else if (matched.event === 'office_entry_clicked') {
    analytics.track('office_entry_clicked', matched.props);
  } else {
    analytics.track('locale_switched', matched.props);
  }
}

/** 挂在 Root 中：空闲懒加载 PostHog、路由变化上报 $pageview、监听全站关键点击。 */
export function useSiteAnalytics(pathname: string, search: string): void {
  useEffect(() => {
    const analytics = siteAnalytics();
    if (!analytics.enabled) return;
    const cancelStart = analytics.start();
    const onClick = (event: MouseEvent) => trackAnchorClick(analytics, event);
    document.addEventListener('click', onClick);
    return () => {
      cancelStart();
      document.removeEventListener('click', onClick);
    };
  }, []);

  useEffect(() => {
    siteAnalytics().trackPageview(pathname, search, window.location.origin);
  }, [pathname, search]);
}
