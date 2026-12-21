/**
 * 依赖输入：GA4 衡量 ID（由调用方从 @huansite/config 读取）与可选的浏览器 window/document 依赖。
 * 目标输出：生产域名判定纯函数、gtag.js 地址构造与页面 load 后空闲加载调度器。
 * 任务边界：只负责在生产域名空闲时动态注入 gtag.js 并执行一次初始化配置，不手动发送 page_view，
 *   不写内联脚本，在预渲染（无 DOM）及非生产域名环境下不插入脚本也不发起请求。
 */

export const GA_PRODUCTION_HOSTS = ['song-zh.com', 'www.song-zh.com'] as const;

export const GA_IDLE_TIMEOUT_MS = 3000;

const productionHostSet: ReadonlySet<string> = new Set(GA_PRODUCTION_HOSTS);

export type GtagFunction = (...args: unknown[]) => void;

export type GtagScriptElement = {
  async: boolean;
  src: string;
};

export type AnalyticsWindow = {
  location: { readonly hostname: string; readonly port: string };
  dataLayer?: unknown[];
  gtag?: GtagFunction;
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

export type AnalyticsDocument = {
  readonly readyState: string;
  readonly head: { appendChild: (node: GtagScriptElement) => unknown } | null;
  readonly documentElement: {
    appendChild: (node: GtagScriptElement) => unknown;
  } | null;
  createElement: (tagName: 'script') => GtagScriptElement;
  querySelector?: (selector: string) => unknown;
};

export type AnalyticsEnv = {
  readonly window: AnalyticsWindow;
  readonly document: AnalyticsDocument;
  readonly now?: () => Date;
};

const initializedWindows = new WeakSet<AnalyticsWindow>();

/** 仅生产域名 song-zh.com 与 www.song-zh.com 的默认端口允许统计。 */
export function isProductionAnalyticsHost(
  hostname: string,
  port = '',
): boolean {
  return port === '' && productionHostSet.has(hostname.toLowerCase());
}

/** 构造 gtag.js 脚本地址。 */
export function gtagScriptSrc(measurementId: string): string {
  return `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(measurementId)}`;
}

function createGtag(dataLayer: unknown[]): GtagFunction {
  return function gtag() {
    // biome-ignore lint/complexity/noArguments: gtag.js 要求推入 dataLayer 的条目为 Arguments 对象，普通数组会被静默忽略
    dataLayer.push(arguments);
  };
}

function resolveBrowserEnv(): AnalyticsEnv | null {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return null;
  }
  return {
    window: window as unknown as AnalyticsWindow,
    document: document as unknown as AnalyticsDocument,
  };
}

function hasExistingScript(doc: AnalyticsDocument, src: string): boolean {
  return Boolean(doc.querySelector?.(`script[src="${src}"]`));
}

/** 在同一 window 上幂等地注入一次 gtag.js 并完成初始化配置。 */
export function injectGoogleAnalytics(
  measurementId: string,
  env: AnalyticsEnv,
): boolean {
  const { window: win, document: doc } = env;
  if (
    !measurementId ||
    !isProductionAnalyticsHost(win.location.hostname, win.location.port)
  ) {
    return false;
  }
  const src = gtagScriptSrc(measurementId);
  if (initializedWindows.has(win) || hasExistingScript(doc, src)) {
    return false;
  }
  const container = doc.head ?? doc.documentElement;
  if (!container) return false;

  initializedWindows.add(win);

  const dataLayer = win.dataLayer ?? [];
  win.dataLayer = dataLayer;
  const gtag = createGtag(dataLayer);
  win.gtag = gtag;
  // 不投放广告：拒绝广告类存储，避免 gtag 向 doubleclick、google.<国家> 发广告受众请求（会被 CSP 拦下并报错）。
  gtag('consent', 'default', {
    ad_storage: 'denied',
    ad_user_data: 'denied',
    ad_personalization: 'denied',
    analytics_storage: 'granted',
  });
  gtag('js', (env.now ?? (() => new Date()))());
  gtag('config', measurementId, {
    allow_google_signals: false,
    allow_ad_personalization_signals: false,
  });

  const script = doc.createElement('script');
  script.async = true;
  script.src = src;
  container.appendChild(script);
  return true;
}

/**
 * 调度 GA4 加载：仅在生产域名执行；等待 window load 后在浏览器空闲时注入 gtag.js。
 * 返回清理函数，供 React useEffect 卸载时取消尚未触发的调度。
 */
export function scheduleGoogleAnalytics(
  measurementId: string,
  injectedEnv?: AnalyticsEnv,
): () => void {
  const env = injectedEnv ?? resolveBrowserEnv();
  if (
    !env ||
    !measurementId ||
    !isProductionAnalyticsHost(
      env.window.location.hostname,
      env.window.location.port,
    ) ||
    initializedWindows.has(env.window)
  ) {
    return () => {};
  }

  let cancelled = false;
  let idleHandle: number | null = null;
  let timeoutHandle: number | null = null;
  let listeningLoad = false;

  const run = () => {
    idleHandle = null;
    timeoutHandle = null;
    if (cancelled) return;
    injectGoogleAnalytics(measurementId, env);
  };

  const scheduleIdle = () => {
    if (cancelled) return;
    if (typeof env.window.requestIdleCallback === 'function') {
      idleHandle = env.window.requestIdleCallback(run, {
        timeout: GA_IDLE_TIMEOUT_MS,
      });
    } else {
      timeoutHandle = env.window.setTimeout(run, 0);
    }
  };

  const onLoad = () => {
    listeningLoad = false;
    scheduleIdle();
  };

  if (env.document.readyState === 'complete') {
    scheduleIdle();
  } else {
    listeningLoad = true;
    env.window.addEventListener('load', onLoad, { once: true });
  }

  return () => {
    cancelled = true;
    if (listeningLoad) {
      env.window.removeEventListener('load', onLoad);
      listeningLoad = false;
    }
    if (idleHandle !== null) {
      env.window.cancelIdleCallback?.(idleHandle);
      idleHandle = null;
    }
    if (timeoutHandle !== null) {
      env.window.clearTimeout(timeoutHandle);
      timeoutHandle = null;
    }
  };
}
