/**
 * 依赖输入：站点 PostHog 项目 token、当前主机名、路由路径、链接点击信息，以及由调用方注入的
 *   客户端加载函数、空闲调度函数、跨页 sessionStorage 与兜底 beacon 传输器。
 * 目标输出：全站 PostHog 上报器（$pageview 路由去重、加载前内存队列与跨页补发、离站 beacon
 *   兜底、会话公共属性同步）、可重试加载器、page_group 映射、站外链接地址脱敏与点击事件分类。
 * 任务边界：纯逻辑，只在生产域名启用，不直接 import posthog-js 运行时代码，也不依赖浏览器全局。
 */
import {
  type Locale,
  localeFromPathname,
  normalizePathname,
  zhPathFromPathname,
} from './locale.ts';
import {
  isOfficeAnalyticsEnabled,
  OFFICE_QUEUE_LIMIT,
  type OfficeCaptureClient,
} from './office-analytics.ts';
import {
  type BeaconTransport,
  buildPosthogBatchPayload,
  mergePendingEvents,
  type PendingSiteEvent,
  POSTHOG_BEACON_PATH,
  readPendingEvents,
  removePendingEvents,
  SITE_PENDING_TTL_MS,
  type StorageLike,
  writePendingEvents,
} from './posthog-fallback.ts';

export const SITE_IDLE_TIMEOUT_MS = 3000;
export const SITE_QUEUE_LIMIT = OFFICE_QUEUE_LIMIT;
export const SITE_SAME_ORIGIN_NAV_WINDOW_MS = 2000;

export type PageGroup =
  | 'home'
  | 'writing_list'
  | 'writing_post'
  | 'projects'
  | 'businesses'
  | 'about'
  | 'office'
  | 'privacy'
  | 'not_found';

export type SiteContext = {
  readonly locale: Locale;
  readonly page_group: PageGroup;
};

export type SiteEventMap = {
  $pageview: {
    $current_url: string;
    $pathname: string;
  };
  outbound_clicked: {
    target: string;
    placement: string;
    href: string;
    locale: Locale;
  };
  office_entry_clicked: {
    from_path: string;
    placement: string;
    locale: Locale;
  };
  locale_switched: {
    from_locale: Locale;
    to_locale: Locale;
    path: string;
  };
};

export type SiteCustomEventName = Exclude<keyof SiteEventMap, '$pageview'>;

export type LinkClickInput = {
  readonly href: string;
  readonly origin: string;
  readonly currentPath: string;
  readonly placement: string;
  readonly isLangSwitch?: boolean;
  readonly explicitTarget?: string | null;
  readonly businessTargetsByHost?: ReadonlyMap<string, string>;
};

export type LinkClickEvent =
  | { event: 'outbound_clicked'; props: SiteEventMap['outbound_clicked'] }
  | {
      event: 'office_entry_clicked';
      props: SiteEventMap['office_entry_clicked'];
    }
  | { event: 'locale_switched'; props: SiteEventMap['locale_switched'] };

export type IdleScheduleWindow = {
  addEventListener: (
    type: 'load',
    listener: () => void,
    options?: { once?: boolean },
  ) => void;
  removeEventListener: (type: 'load', listener: () => void) => void;
  requestIdleCallback?: (
    callback: () => void,
    options?: { timeout?: number },
  ) => number;
  cancelIdleCallback?: (handle: number) => void;
  setTimeout: (callback: () => void, ms?: number) => number;
  clearTimeout: (handle: number) => void;
};

export type SiteAnalyticsDeps = {
  readonly token: string;
  readonly hostname: string;
  readonly port?: string;
  readonly load: () => Promise<OfficeCaptureClient>;
  readonly schedule: (run: () => void) => (() => void) | undefined;
  readonly now?: () => Date;
  readonly storage?: StorageLike | null;
  readonly storageTtlMs?: number;
  readonly beacon?: BeaconTransport;
  readonly getDistinctId?: () => string;
};

export type SiteAnalytics = {
  readonly enabled: boolean;
  trackPageview: (
    pathname: string,
    search: string,
    origin: string,
    occurredAt?: Date,
  ) => boolean;
  track: <K extends SiteCustomEventName>(
    name: K,
    props: SiteEventMap[K],
    occurredAt?: Date,
  ) => void;
  prepareSameOriginNavigation: () => boolean;
  flushBeacon: () => boolean | Promise<boolean>;
  handlePageHide: () => void;
  start: () => () => void;
};

const IGNORED_SCHEMES = new Set(['javascript:', 'data:', 'blob:', 'about:']);

function isOfficePath(pathname: string): boolean {
  const zhPath = zhPathFromPathname(pathname);
  return zhPath === '/office' || zhPath.startsWith('/office/');
}

/** 去掉 /en 前缀后把路径归类到 page_group；未匹配路由归为 not_found。 */
export function pageGroupFromPathname(pathname: string): PageGroup {
  const zhPath = zhPathFromPathname(pathname);
  if (zhPath === '/') return 'home';
  if (zhPath === '/writing') return 'writing_list';
  if (zhPath.startsWith('/writing/')) return 'writing_post';
  if (zhPath === '/projects') return 'projects';
  if (zhPath === '/businesses') return 'businesses';
  if (zhPath === '/about') return 'about';
  if (zhPath === '/office' || zhPath.startsWith('/office/')) return 'office';
  if (zhPath === '/privacy') return 'privacy';
  return 'not_found';
}

function parseUrl(rawHref: string, origin: string): URL | null {
  try {
    return new URL(rawHref.trim(), origin);
  } catch {
    return null;
  }
}

function githubTarget(pathname: string): string {
  const segments = pathname.split('/').filter(Boolean);
  if (segments.length === 1) return 'github_profile';
  return segments.length >= 2 ? 'github_repo' : 'github';
}

/**
 * 站外链接地址脱敏：http(s) 只保留 origin + pathname（去掉 query、hash 与凭据）；
 * mailto: 等特殊协议统一脱敏为 `<scheme>:redacted`，避免泄露邮箱或电话。
 * 站内链接与非法/忽略协议返回 null。
 */
export function sanitizeOutboundHref(
  rawHref: string,
  origin: string,
): string | null {
  const trimmed = rawHref.trim();
  if (!trimmed || trimmed.startsWith('#')) return null;
  const url = parseUrl(trimmed, origin);
  if (!url) return null;
  const protocol = url.protocol.toLowerCase();
  if (IGNORED_SCHEMES.has(protocol)) return null;
  if (protocol === 'http:' || protocol === 'https:') {
    return url.origin === origin ? null : `${url.origin}${url.pathname}`;
  }
  return `${protocol}redacted`;
}

/** 根据站外链接目标与业务域名映射识别稳定的 target 标识。 */
export function classifyOutboundTarget(
  rawHref: string,
  origin: string,
  options: {
    readonly explicitTarget?: string | null;
    readonly businessTargetsByHost?: ReadonlyMap<string, string>;
  } = {},
): string {
  const explicit = options.explicitTarget?.trim();
  if (explicit) return explicit;
  const url = parseUrl(rawHref, origin);
  if (!url) return 'external';
  const protocol = url.protocol.toLowerCase();
  if (protocol === 'mailto:') return 'email';
  if (protocol !== 'http:' && protocol !== 'https:') {
    return protocol.replace(/:$/, '') || 'external';
  }
  const hostname = url.hostname.toLowerCase();
  const host = hostname.replace(/^www\./, '');
  if (host === 'github.com') return githubTarget(url.pathname);
  if (host === 'x.com' || host === 'twitter.com') return 'x';
  return options.businessTargetsByHost?.get(hostname) ?? host;
}

function classifyInternalClick(
  currentPath: string,
  targetPath: string,
  placement: string,
  isLangSwitch?: boolean,
): LinkClickEvent | null {
  if (targetPath === currentPath) return null;
  const locale = localeFromPathname(currentPath);
  const targetIsOffice = isOfficePath(targetPath);
  if (targetIsOffice) {
    return isOfficePath(currentPath)
      ? null
      : {
          event: 'office_entry_clicked',
          props: { from_path: currentPath, placement, locale },
        };
  }
  const targetLocale = localeFromPathname(targetPath);
  const switched =
    isLangSwitch ||
    zhPathFromPathname(targetPath) === zhPathFromPathname(currentPath);
  if (targetLocale !== locale && switched) {
    return {
      event: 'locale_switched',
      props: {
        from_locale: locale,
        to_locale: targetLocale,
        path: currentPath,
      },
    };
  }
  return null;
}

/** 将页面上的链接点击归类为全站三个自定义事件之一；普通站内跳转返回 null。 */
export function classifyLinkClick(
  input: LinkClickInput,
): LinkClickEvent | null {
  const trimmed = input.href.trim();
  if (!trimmed || trimmed.startsWith('#')) return null;
  const currentPath = normalizePathname(input.currentPath);
  const outboundHref = sanitizeOutboundHref(trimmed, input.origin);
  if (outboundHref !== null) {
    return {
      event: 'outbound_clicked',
      props: {
        target: classifyOutboundTarget(trimmed, input.origin, {
          explicitTarget: input.explicitTarget,
          businessTargetsByHost: input.businessTargetsByHost,
        }),
        placement: input.placement,
        href: outboundHref,
        locale: localeFromPathname(currentPath),
      },
    };
  }
  const url = parseUrl(trimmed, input.origin);
  if (!url || (url.protocol !== 'http:' && url.protocol !== 'https:')) {
    return null;
  }
  return classifyInternalClick(
    currentPath,
    normalizePathname(url.pathname),
    input.placement,
    input.isLangSwitch,
  );
}

/** 判断链接是否指向同源的另一页面（排除页内锚点、站外链接与特殊协议）。 */
export function isSameOriginPageHref(
  rawHref: string,
  origin: string,
  currentPath: string,
  currentSearch = '',
): boolean {
  const trimmed = rawHref.trim();
  if (!trimmed || trimmed.startsWith('#')) return false;
  const url = parseUrl(trimmed, origin);
  if (!url) return false;
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return false;
  if (url.origin !== origin) return false;
  const sameDocument =
    normalizePathname(url.pathname) === normalizePathname(currentPath) &&
    url.search === currentSearch;
  return !sameDocument;
}

/**
 * 缓存异步加载 Promise：成功或进行中时复用同一份引用；
 * 一旦失败则只清掉本次失败对应的引用，允许后续调用重新加载。
 */
export function createRetriableLoader<T>(
  load: () => Promise<T>,
): () => Promise<T> {
  let pending: Promise<T> | null = null;
  return () => {
    if (!pending) {
      const current = Promise.resolve()
        .then(load)
        .catch((error: unknown) => {
          if (pending === current) pending = null;
          throw error;
        });
      pending = current;
    }
    return pending;
  };
}

/** 等待页面 load 完成后，在浏览器空闲时执行回调（不支持 requestIdleCallback 时降级 setTimeout）。 */
export function scheduleIdleAfterLoad(
  win: IdleScheduleWindow,
  doc: { readonly readyState: string },
  run: () => void,
  timeoutMs = SITE_IDLE_TIMEOUT_MS,
): () => void {
  let cancelled = false;
  let idleHandle: number | null = null;
  let timeoutHandle: number | null = null;
  let listeningLoad = false;

  const invoke = () => {
    idleHandle = null;
    timeoutHandle = null;
    if (!cancelled) run();
  };

  const scheduleIdle = () => {
    if (cancelled) return;
    if (typeof win.requestIdleCallback === 'function') {
      idleHandle = win.requestIdleCallback(invoke, { timeout: timeoutMs });
    } else {
      timeoutHandle = win.setTimeout(invoke, 0);
    }
  };

  const onLoad = () => {
    listeningLoad = false;
    scheduleIdle();
  };

  if (doc.readyState === 'complete') {
    scheduleIdle();
  } else {
    listeningLoad = true;
    win.addEventListener('load', onLoad, { once: true });
  }

  return () => {
    cancelled = true;
    if (listeningLoad) {
      win.removeEventListener('load', onLoad);
      listeningLoad = false;
    }
    if (idleHandle !== null) {
      win.cancelIdleCallback?.(idleHandle);
      idleHandle = null;
    }
    if (timeoutHandle !== null) {
      win.clearTimeout(timeoutHandle);
      timeoutHandle = null;
    }
  };
}

function nextEventId(at: Date, seq: number): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${at.getTime().toString(36)}-${seq.toString(36)}-${rand}`;
}

export function createSiteAnalytics(deps: SiteAnalyticsDeps): SiteAnalytics {
  const enabled = isOfficeAnalyticsEnabled(
    deps.hostname,
    deps.token,
    deps.port,
  );
  const now = () => (deps.now ?? (() => new Date()))();
  const ttlMs = deps.storageTtlMs ?? SITE_PENDING_TTL_MS;
  let context: SiteContext | null = null;
  let lastPageKey: string | null = null;
  let client: OfficeCaptureClient | null = null;
  let started = false;
  let seq = 0;
  let queue: PendingSiteEvent[] = [];
  let sameOriginNavAt: number | null = null;
  const inFlightIds = new Set<string>();

  const registerSession = (next: SiteContext) => {
    try {
      client?.registerForSession?.(next);
    } catch {
      // 统计出错不能影响页面。
    }
  };

  const send = (event: PendingSiteEvent) => {
    try {
      client?.capture(event.name, event.properties, event.at);
    } catch {
      // 统计出错不能影响页面。
    }
  };

  const enqueue = (
    name: string,
    properties: Record<string, unknown>,
    at: Date,
  ) => {
    seq += 1;
    const event: PendingSiteEvent = {
      id: nextEventId(at, seq),
      name,
      properties,
      at,
    };
    if (client) {
      send(event);
      return;
    }
    queue.push(event);
    if (queue.length > SITE_QUEUE_LIMIT) queue.shift();
  };

  const persistPending = (): boolean => {
    if (!enabled || client || !deps.storage) return false;
    const stored = readPendingEvents(
      deps.storage,
      now().getTime(),
      SITE_QUEUE_LIMIT,
      ttlMs,
    );
    const merged = mergePendingEvents(stored, queue, SITE_QUEUE_LIMIT);
    return writePendingEvents(deps.storage, merged, SITE_QUEUE_LIMIT);
  };

  const clearDelivered = (ids: ReadonlySet<string>) => {
    queue = queue.filter((event) => !ids.has(event.id));
    removePendingEvents(
      deps.storage,
      ids,
      now().getTime(),
      SITE_QUEUE_LIMIT,
      ttlMs,
    );
  };

  const settleAsyncBeacon = (
    events: readonly PendingSiteEvent[],
    ids: ReadonlySet<string>,
    ok: boolean,
  ) => {
    for (const id of ids) inFlightIds.delete(id);
    if (ok) {
      clearDelivered(ids);
      return;
    }
    if (client) {
      for (const event of events) send(event);
      clearDelivered(ids);
      return;
    }
    persistPending();
  };

  const collectUnsent = (): PendingSiteEvent[] => {
    const stored = readPendingEvents(
      deps.storage,
      now().getTime(),
      SITE_QUEUE_LIMIT,
      ttlMs,
    );
    return mergePendingEvents(stored, queue, SITE_QUEUE_LIMIT).filter(
      (event) => !inFlightIds.has(event.id),
    );
  };

  const trackBeaconResult = (
    unsent: readonly PendingSiteEvent[],
    ids: ReadonlySet<string>,
    result: boolean | Promise<boolean>,
  ): boolean | Promise<boolean> => {
    if (result === true) {
      clearDelivered(ids);
      return true;
    }
    if (result === false) {
      persistPending();
      return false;
    }
    for (const id of ids) inFlightIds.add(id);
    return result.then(
      (ok) => {
        settleAsyncBeacon(unsent, ids, ok);
        return ok;
      },
      () => {
        settleAsyncBeacon(unsent, ids, false);
        return false;
      },
    );
  };

  const flushBeacon = (): boolean | Promise<boolean> => {
    if (!enabled || client) return false;
    const unsent = collectUnsent();
    if (unsent.length === 0) return false;
    if (!deps.beacon) {
      persistPending();
      return false;
    }
    const distinctId = deps.getDistinctId?.() ?? 'anonymous';
    const body = buildPosthogBatchPayload(deps.token, distinctId, unsent);
    const ids = new Set(unsent.map((event) => event.id));
    try {
      return trackBeaconResult(
        unsent,
        ids,
        deps.beacon(POSTHOG_BEACON_PATH, body),
      );
    } catch {
      persistPending();
      return false;
    }
  };

  const replayOnReady = (loaded: OfficeCaptureClient) => {
    client = loaded;
    const stored = readPendingEvents(
      deps.storage,
      now().getTime(),
      SITE_QUEUE_LIMIT,
      ttlMs,
    ).filter((event) => !inFlightIds.has(event.id));
    const storedIds = new Set(stored.map((event) => event.id));
    removePendingEvents(
      deps.storage,
      storedIds,
      now().getTime(),
      SITE_QUEUE_LIMIT,
      ttlMs,
    );
    const local = queue.filter((event) => !inFlightIds.has(event.id));
    queue = queue.filter((event) => inFlightIds.has(event.id));
    const replay = mergePendingEvents(stored, local, SITE_QUEUE_LIMIT);
    for (const event of replay) send(event);
    if (context) registerSession(context);
  };

  return {
    enabled,
    trackPageview(pathname, search, origin, occurredAt) {
      if (!enabled) return false;
      const normalized = normalizePathname(pathname);
      const key = `${normalized}${search}`;
      if (key === lastPageKey) return false;
      lastPageKey = key;
      const nextContext: SiteContext = {
        locale: localeFromPathname(normalized),
        page_group: pageGroupFromPathname(normalized),
      };
      context = nextContext;
      registerSession(nextContext);
      enqueue(
        '$pageview',
        {
          ...nextContext,
          $current_url: `${origin}${normalized}${search}`,
          $pathname: normalized,
        },
        occurredAt ?? now(),
      );
      return true;
    },
    track(name, props, occurredAt) {
      if (!enabled) return;
      enqueue(name, { ...(context ?? {}), ...props }, occurredAt ?? now());
    },
    prepareSameOriginNavigation() {
      if (!enabled || client) return false;
      sameOriginNavAt = now().getTime();
      return persistPending();
    },
    flushBeacon,
    handlePageHide() {
      if (!enabled || client) return;
      const navAt = sameOriginNavAt;
      sameOriginNavAt = null;
      const isSameOrigin =
        navAt !== null &&
        now().getTime() - navAt <= SITE_SAME_ORIGIN_NAV_WINDOW_MS;
      if (isSameOrigin && persistPending()) {
        queue = [];
        return;
      }
      flushBeacon();
    },
    start() {
      if (!enabled || started) return () => {};
      started = true;
      let settled = false;
      const cancel = deps.schedule(() => {
        settled = true;
        deps
          .load()
          .then(replayOnReady)
          .catch(() => {
            started = false;
            queue = [];
          });
      });
      return () => {
        if (!settled) {
          started = false;
          cancel?.();
        }
      };
    },
  };
}
