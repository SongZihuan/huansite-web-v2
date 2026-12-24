import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { localeFromPathname } from './locale.ts';
import type { OfficeCaptureClient } from './office-analytics.ts';
import {
  type BeaconTransport,
  createBeaconTransport,
  createDistinctIdResolver,
  POSTHOG_ANON_ID_STORAGE_KEY,
  POSTHOG_BEACON_PATH,
  posthogPersistenceKey,
  readBootstrapDistinctId,
  readSdkDistinctId,
  SITE_PENDING_STORAGE_KEY,
  type StorageLike,
} from './posthog-fallback.ts';
import {
  classifyLinkClick,
  classifyOutboundTarget,
  createRetriableLoader,
  createSiteAnalytics,
  type IdleScheduleWindow,
  isSameOriginPageHref,
  pageGroupFromPathname,
  SITE_IDLE_TIMEOUT_MS,
  SITE_QUEUE_LIMIT,
  sanitizeOutboundHref,
  scheduleIdleAfterLoad,
} from './site-analytics.ts';

type Captured = {
  event: string;
  properties: Record<string, unknown>;
  timestamp: Date;
};

function createMemoryStorage(): StorageLike & {
  data: Map<string, string>;
} {
  const data = new Map<string, string>();
  return {
    data,
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => {
      data.set(key, value);
    },
    removeItem: (key) => {
      data.delete(key);
    },
  };
}

function setup(
  hostname: string,
  options: {
    failLoad?: boolean;
    port?: string;
    storage?: StorageLike | null;
    storageTtlMs?: number;
    beacon?: BeaconTransport;
    getDistinctId?: () => string;
    startClock?: number;
  } = {},
) {
  let clock = options.startClock ?? 1_000;
  let failLoad = options.failLoad ?? false;
  const captured: Captured[] = [];
  const registered: Array<Record<string, unknown>> = [];
  const scheduled: Array<() => void> = [];
  let loads = 0;

  const client: OfficeCaptureClient = {
    capture: (event, properties, timestamp) =>
      captured.push({ event, properties, timestamp }),
    registerForSession: (properties) => registered.push({ ...properties }),
  };

  const analytics = createSiteAnalytics({
    token: 'phc_test',
    hostname,
    port: options.port,
    storage: options.storage,
    storageTtlMs: options.storageTtlMs,
    beacon: options.beacon,
    getDistinctId: options.getDistinctId,
    load: async () => {
      loads += 1;
      if (failLoad) throw new Error('load failed');
      return client;
    },
    schedule: (run) => {
      scheduled.push(run);
      return () => {
        const index = scheduled.indexOf(run);
        if (index >= 0) scheduled.splice(index, 1);
      };
    },
    now: () => new Date(clock++),
  });

  const flush = async () => {
    for (const run of scheduled.splice(0)) run();
    await Promise.resolve();
    await Promise.resolve();
  };

  return {
    analytics,
    captured,
    registered,
    flush,
    loads: () => loads,
    setFailLoad: (value: boolean) => {
      failLoad = value;
    },
    advanceClock: (ms: number) => {
      clock += ms;
    },
  };
}

describe('locale 与 page_group 映射', () => {
  test('中文与英文路径按 /en 前缀判断 locale', () => {
    assert.equal(localeFromPathname('/'), 'zh');
    assert.equal(localeFromPathname('/writing/hello'), 'zh');
    assert.equal(localeFromPathname('/office/floor'), 'zh');
    assert.equal(localeFromPathname('/en'), 'en');
    assert.equal(localeFromPathname('/en/'), 'en');
    assert.equal(localeFromPathname('/en/projects'), 'en');
    assert.equal(localeFromPathname('/en/writing/hello'), 'en');
    assert.equal(localeFromPathname('/english'), 'zh');
  });

  test('中英文各常规页面与 /office 子路由正确映射到 page_group', () => {
    const cases: readonly (readonly [string, string])[] = [
      ['/', 'home'],
      ['/en', 'home'],
      ['/en/', 'home'],
      ['/writing', 'writing_list'],
      ['/writing/', 'writing_list'],
      ['/en/writing', 'writing_list'],
      ['/writing/post-1', 'writing_post'],
      ['/en/writing/post-1', 'writing_post'],
      ['/projects', 'projects'],
      ['/en/projects', 'projects'],
      ['/businesses', 'businesses'],
      ['/en/businesses', 'businesses'],
      ['/about', 'about'],
      ['/en/about', 'about'],
      ['/office', 'office'],
      ['/office/floor', 'office'],
      ['/office/chat', 'office'],
      ['/office/projects', 'office'],
      ['/office/writing/post-1', 'office'],
      ['/en/office', 'office'],
      ['/privacy', 'privacy'],
      ['/en/privacy', 'privacy'],
      ['/404', 'not_found'],
      ['/does-not-exist', 'not_found'],
    ];
    for (const [pathname, expected] of cases) {
      assert.equal(pageGroupFromPathname(pathname), expected, pathname);
    }
  });
});

describe('sanitizeOutboundHref', () => {
  const origin = 'https://song-zh.com';

  test('站外 http/https 链接只保留 origin + pathname，严格去掉 query 和 hash', () => {
    assert.equal(
      sanitizeOutboundHref(
        'https://tools.song-zh.com/json?utm_source=song-zh&token=secret#preview',
        origin,
      ),
      'https://tools.song-zh.com/json',
    );
    assert.equal(
      sanitizeOutboundHref(
        'https://github.com/SongZihuan/huansite-web-v2?tab=readme#top',
        origin,
      ),
      'https://github.com/SongZihuan/huansite-web-v2',
    );
  });

  test('站外链接包含用户信息时自动剥离凭据', () => {
    assert.equal(
      sanitizeOutboundHref('https://user:pass@example.com/a?x=1#y', origin),
      'https://example.com/a',
    );
  });

  test('mailto 与 tel 等特殊协议脱敏处理，不泄露邮箱或号码', () => {
    assert.equal(
      sanitizeOutboundHref('mailto:test@example.com?subject=hi', origin),
      'mailto:redacted',
    );
    assert.equal(
      sanitizeOutboundHref('MAILTO:Test@example.com', origin),
      'mailto:redacted',
    );
    assert.equal(
      sanitizeOutboundHref('tel:+8613800138000', origin),
      'tel:redacted',
    );
  });

  test('站内链接、页内锚点与 javascript 协议返回 null', () => {
    assert.equal(sanitizeOutboundHref('/about', origin), null);
    assert.equal(
      sanitizeOutboundHref('https://song-zh.com/projects', origin),
      null,
    );
    assert.equal(sanitizeOutboundHref('#contact', origin), null);
    assert.equal(sanitizeOutboundHref('javascript:void(0)', origin), null);
    assert.equal(sanitizeOutboundHref('', origin), null);
  });
});

describe('classifyOutboundTarget 与三个全站自定义事件', () => {
  const origin = 'https://song-zh.com';
  const businessHosts = new Map([
    ['tools.song-zh.com', 'huan-tools'],
    ['applaunchkit.com', 'app-launch-kit'],
  ]);

  test('识别 github_profile、github_repo、x、email、业务产品与其他外链域名', () => {
    assert.equal(
      classifyOutboundTarget('https://github.com/SongZihuan', origin),
      'github_profile',
    );
    assert.equal(
      classifyOutboundTarget(
        'https://github.com/SongZihuan/huansite-web-v2',
        origin,
      ),
      'github_repo',
    );
    assert.equal(
      classifyOutboundTarget('https://x.com/songzihuan0630', origin),
      'x',
    );
    assert.equal(
      classifyOutboundTarget('mailto:author@example.com', origin),
      'email',
    );
    assert.equal(
      classifyOutboundTarget(
        'https://tools.song-zh.com/?utm_source=x',
        origin,
        {
          businessTargetsByHost: businessHosts,
        },
      ),
      'huan-tools',
    );
    assert.equal(
      classifyOutboundTarget('https://applaunchkit.com/docs', origin, {
        businessTargetsByHost: businessHosts,
      }),
      'app-launch-kit',
    );
    assert.equal(
      classifyOutboundTarget('https://www.example.com/a', origin),
      'example.com',
    );
  });

  test('显式 explicitTarget 优先于 URL 推断', () => {
    assert.equal(
      classifyOutboundTarget('https://example.com/tool', origin, {
        explicitTarget: 'huan-tools',
      }),
      'huan-tools',
    );
  });

  test('站外链接点击返回 outbound_clicked 及脱敏后的属性', () => {
    const res = classifyLinkClick({
      href: 'https://tools.song-zh.com/fmt?utm_source=song-zh#main',
      origin,
      currentPath: '/en/businesses',
      placement: 'businesses',
      businessTargetsByHost: businessHosts,
    });
    assert.deepEqual(res, {
      event: 'outbound_clicked',
      props: {
        target: 'huan-tools',
        placement: 'businesses',
        href: 'https://tools.song-zh.com/fmt',
        locale: 'en',
      },
    });
  });

  test('mailto 点击返回 outbound_clicked 且 href 不含邮箱地址', () => {
    const res = classifyLinkClick({
      href: 'mailto:test@example.com?subject=hello',
      origin,
      currentPath: '/about',
      placement: 'footer',
    });
    assert.deepEqual(res, {
      event: 'outbound_clicked',
      props: {
        target: 'email',
        placement: 'footer',
        href: 'mailto:redacted',
        locale: 'zh',
      },
    });
  });

  test('从官网页面点击进入 /office 或 /en/office 返回 office_entry_clicked', () => {
    assert.deepEqual(
      classifyLinkClick({
        href: '/office',
        origin,
        currentPath: '/',
        placement: 'home_hero',
      }),
      {
        event: 'office_entry_clicked',
        props: {
          from_path: '/',
          placement: 'home_hero',
          locale: 'zh',
        },
      },
    );
    assert.deepEqual(
      classifyLinkClick({
        href: '/en/office',
        origin,
        currentPath: '/en/about',
        placement: 'header',
      }),
      {
        event: 'office_entry_clicked',
        props: {
          from_path: '/en/about',
          placement: 'header',
          locale: 'en',
        },
      },
    );
  });

  test('已在 /office 内互相跳转不触发 office_entry_clicked', () => {
    assert.equal(
      classifyLinkClick({
        href: '/office/projects',
        origin,
        currentPath: '/office/floor',
        placement: 'office_menu',
      }),
      null,
    );
  });

  test('切换中英文返回 locale_switched，且属性包含 from_locale、to_locale、path', () => {
    assert.deepEqual(
      classifyLinkClick({
        href: '/en/projects',
        origin,
        currentPath: '/projects',
        placement: 'header',
        isLangSwitch: true,
      }),
      {
        event: 'locale_switched',
        props: {
          from_locale: 'zh',
          to_locale: 'en',
          path: '/projects',
        },
      },
    );
    assert.deepEqual(
      classifyLinkClick({
        href: '/writing/post-1',
        origin,
        currentPath: '/en/writing/post-1',
        placement: 'writing_inline',
      }),
      {
        event: 'locale_switched',
        props: {
          from_locale: 'en',
          to_locale: 'zh',
          path: '/en/writing/post-1',
        },
      },
    );
  });

  test('普通站内同语言跳转不触发任何自定义事件', () => {
    assert.equal(
      classifyLinkClick({
        href: '/projects',
        origin,
        currentPath: '/',
        placement: 'header',
      }),
      null,
    );
  });
});

describe('createSiteAnalytics：域名门控、SPA $pageview 与加载前队列', () => {
  test('非生产域名与带端口本地访问不加载 SDK 也不上报', async () => {
    for (const [hostname, port] of [
      ['localhost', ''],
      ['127.0.0.1', '5173'],
      ['pr-99-huansite-web-v2.songzihuan.workers.dev', ''],
      ['song-zh.com', '8799'],
      ['www.song-zh.com', '8799'],
      ['', ''],
    ] as const) {
      const { analytics, captured, flush, loads } = setup(hostname, { port });
      assert.equal(analytics.enabled, false, `${hostname}:${port}`);
      assert.equal(
        analytics.trackPageview('/', '', `https://${hostname || 'localhost'}`),
        false,
      );
      analytics.track('locale_switched', {
        from_locale: 'zh',
        to_locale: 'en',
        path: '/',
      });
      analytics.start();
      await flush();
      assert.equal(loads(), 0);
      assert.equal(captured.length, 0);
    }
  });

  test('song-zh.com 与 www.song-zh.com 默认端口启用统计', async () => {
    for (const hostname of ['song-zh.com', 'www.song-zh.com']) {
      const { analytics, captured, flush } = setup(hostname);
      assert.equal(analytics.enabled, true, hostname);
      analytics.trackPageview('/', '', `https://${hostname}`);
      analytics.start();
      await flush();
      assert.equal(captured.length, 1);
      assert.equal(captured[0]?.event, '$pageview');
    }
  });

  test('SPA $pageview 首次进入不重复、客户端跳转（含中英文与 /office）不漏记', async () => {
    const { analytics, captured, registered, flush } = setup('song-zh.com');
    analytics.start();
    await flush();

    assert.equal(analytics.trackPageview('/', '', 'https://song-zh.com'), true);
    // 同路径重复调用（例如严格模式重复 effect 或同页锚点）不重复记
    assert.equal(
      analytics.trackPageview('/', '', 'https://song-zh.com'),
      false,
    );
    assert.equal(
      analytics.trackPageview('/en/projects', '', 'https://song-zh.com'),
      true,
    );
    assert.equal(
      analytics.trackPageview('/office', '', 'https://song-zh.com'),
      true,
    );
    assert.equal(
      analytics.trackPageview('/office/floor', '', 'https://song-zh.com'),
      true,
    );
    assert.equal(
      analytics.trackPageview(
        '/writing',
        '?category=tech',
        'https://song-zh.com',
      ),
      true,
    );

    assert.deepEqual(
      captured.map((item) => ({
        event: item.event,
        url: item.properties.$current_url,
        locale: item.properties.locale,
        page_group: item.properties.page_group,
      })),
      [
        {
          event: '$pageview',
          url: 'https://song-zh.com/',
          locale: 'zh',
          page_group: 'home',
        },
        {
          event: '$pageview',
          url: 'https://song-zh.com/en/projects',
          locale: 'en',
          page_group: 'projects',
        },
        {
          event: '$pageview',
          url: 'https://song-zh.com/office',
          locale: 'zh',
          page_group: 'office',
        },
        {
          event: '$pageview',
          url: 'https://song-zh.com/office/floor',
          locale: 'zh',
          page_group: 'office',
        },
        {
          event: '$pageview',
          url: 'https://song-zh.com/writing?category=tech',
          locale: 'zh',
          page_group: 'writing_list',
        },
      ],
    );
    assert.deepEqual(registered.at(-1), {
      locale: 'zh',
      page_group: 'writing_list',
    });
  });

  test('加载前队列保留事件顺序、原始发生时刻与当时的 locale / page_group', async () => {
    const { analytics, captured, registered, flush } = setup('song-zh.com');
    analytics.trackPageview('/', '', 'https://song-zh.com');
    analytics.track('outbound_clicked', {
      target: 'github_profile',
      placement: 'header',
      href: 'https://github.com/SongZihuan',
      locale: 'zh',
    });
    analytics.trackPageview('/en/about', '', 'https://song-zh.com');
    analytics.track('office_entry_clicked', {
      from_path: '/en/about',
      placement: 'header',
      locale: 'en',
    });
    assert.equal(captured.length, 0);

    analytics.start();
    await flush();

    assert.equal(captured.length, 4);
    assert.deepEqual(
      captured.map((item) => [item.event, item.timestamp.getTime()]),
      [
        ['$pageview', 1000],
        ['outbound_clicked', 1001],
        ['$pageview', 1002],
        ['office_entry_clicked', 1003],
      ],
    );
    assert.equal(captured[0]?.properties.page_group, 'home');
    assert.equal(captured[1]?.properties.page_group, 'home');
    assert.equal(captured[2]?.properties.page_group, 'about');
    assert.equal(captured[2]?.properties.locale, 'en');
    assert.equal(captured[3]?.properties.page_group, 'about');
    // 会话公共属性同步到最新路由，保证后续自动 $pageleave 带正确属性
    assert.deepEqual(registered, [{ locale: 'en', page_group: 'about' }]);
  });

  test('加载前队列超过上限时丢弃最早的事件', async () => {
    const { analytics, captured, flush } = setup('song-zh.com');
    for (let i = 0; i < SITE_QUEUE_LIMIT + 3; i += 1) {
      analytics.track('locale_switched', {
        from_locale: 'zh',
        to_locale: 'en',
        path: `/p-${i}`,
      });
    }
    analytics.start();
    await flush();
    assert.equal(captured.length, SITE_QUEUE_LIMIT);
    assert.equal(captured[0]?.properties.path, '/p-3');
  });

  test('空闲回调触发前取消 start，再次 start 仍可正常加载一次', async () => {
    const { analytics, captured, flush, loads } = setup('song-zh.com');
    analytics.trackPageview('/', '', 'https://song-zh.com');
    const cancel = analytics.start();
    cancel();
    await flush();
    assert.equal(loads(), 0);

    analytics.start();
    await flush();
    assert.equal(loads(), 1);
    assert.equal(captured.length, 1);
  });

  test('SDK 加载失败不抛错，并清空待发队列', async () => {
    const { analytics, captured, flush } = setup('song-zh.com', {
      failLoad: true,
    });
    analytics.trackPageview('/', '', 'https://song-zh.com');
    analytics.start();
    await flush();
    assert.equal(captured.length, 0);
  });
});

describe('scheduleIdleAfterLoad', () => {
  function createFakeWindow(withIdle = true) {
    const loadListeners = new Set<() => void>();
    const idleCallbacks = new Map<
      number,
      { fn: () => void; timeout: number | undefined }
    >();
    const timeoutCallbacks = new Map<number, () => void>();
    let id = 1;
    const win: IdleScheduleWindow = {
      addEventListener(_type, fn) {
        loadListeners.add(fn);
      },
      removeEventListener(_type, fn) {
        loadListeners.delete(fn);
      },
      setTimeout(fn) {
        const handle = id++;
        timeoutCallbacks.set(handle, fn);
        return handle;
      },
      clearTimeout(handle) {
        timeoutCallbacks.delete(handle);
      },
    };
    if (withIdle) {
      win.requestIdleCallback = (fn, opts) => {
        const handle = id++;
        idleCallbacks.set(handle, { fn, timeout: opts?.timeout });
        return handle;
      };
      win.cancelIdleCallback = (handle) => {
        idleCallbacks.delete(handle);
      };
    }
    return {
      win,
      loadListeners,
      idleCallbacks,
      timeoutCallbacks,
      fireLoad() {
        for (const fn of [...loadListeners]) {
          loadListeners.delete(fn);
          fn();
        }
      },
      fireIdle() {
        for (const [k, v] of [...idleCallbacks]) {
          idleCallbacks.delete(k);
          v.fn();
        }
      },
      fireTimeouts() {
        for (const [k, fn] of [...timeoutCallbacks]) {
          timeoutCallbacks.delete(k);
          fn();
        }
      },
    };
  }

  test('页面未完成 load 时先等待 load 再进入 requestIdleCallback', () => {
    const fake = createFakeWindow(true);
    let ran = 0;
    scheduleIdleAfterLoad(fake.win, { readyState: 'loading' }, () => {
      ran += 1;
    });
    assert.equal(fake.loadListeners.size, 1);
    assert.equal(fake.idleCallbacks.size, 0);

    fake.fireLoad();
    assert.equal(fake.idleCallbacks.size, 1);
    const [entry] = [...fake.idleCallbacks.values()];
    assert.equal(entry?.timeout, SITE_IDLE_TIMEOUT_MS);
    assert.equal(ran, 0);

    fake.fireIdle();
    assert.equal(ran, 1);
  });

  test('不支持 requestIdleCallback 时降级为 setTimeout', () => {
    const fake = createFakeWindow(false);
    let ran = 0;
    scheduleIdleAfterLoad(fake.win, { readyState: 'complete' }, () => {
      ran += 1;
    });
    assert.equal(fake.timeoutCallbacks.size, 1);
    fake.fireTimeouts();
    assert.equal(ran, 1);
  });

  test('取消函数在回调前清理监听与调度', () => {
    const fake = createFakeWindow(true);
    let ran = 0;
    const cancel = scheduleIdleAfterLoad(
      fake.win,
      { readyState: 'loading' },
      () => {
        ran += 1;
      },
    );
    fake.fireLoad();
    cancel();
    assert.equal(fake.idleCallbacks.size, 0);
    fake.fireIdle();
    assert.equal(ran, 0);
  });
});

describe('createRetriableLoader 与加载失败重试', () => {
  test('首次加载失败后不缓存失败 Promise，再次调用重新加载并成功缓存', async () => {
    let attempts = 0;
    const load = createRetriableLoader(async () => {
      attempts += 1;
      if (attempts === 1) throw new Error('chunk failed');
      return { id: attempts };
    });

    await assert.rejects(() => load(), /chunk failed/);
    const firstSuccess = await load();
    const cachedSuccess = await load();
    assert.equal(attempts, 2);
    assert.equal(firstSuccess, cachedSuccess);
    assert.deepEqual(firstSuccess, { id: 2 });
  });

  test('并发调用共享同一次加载 Promise，失败后同步释放缓存', async () => {
    let attempts = 0;
    const load = createRetriableLoader(async () => {
      attempts += 1;
      await Promise.resolve();
      if (attempts === 1) throw new Error('network error');
      return 'ready';
    });

    const p1 = load();
    const p2 = load();
    assert.equal(p1, p2);
    await assert.rejects(() => p1, /network error/);
    assert.equal(attempts, 1);

    const value = await load();
    assert.equal(value, 'ready');
    assert.equal(attempts, 2);
  });

  test('createSiteAnalytics 在首次加载失败后再次 start 可重试并成功上报', async () => {
    const { analytics, captured, flush, loads, setFailLoad } = setup(
      'song-zh.com',
      { failLoad: true },
    );
    analytics.trackPageview('/', '', 'https://song-zh.com');
    analytics.start();
    await flush();
    assert.equal(loads(), 1);
    assert.equal(captured.length, 0);

    setFailLoad(false);
    analytics.start();
    await flush();
    assert.equal(loads(), 2);

    analytics.trackPageview('/about', '', 'https://song-zh.com');
    assert.equal(captured.length, 1);
    assert.equal(captured[0]?.properties.$pathname, '/about');
  });
});

describe('isSameOriginPageHref', () => {
  const origin = 'https://song-zh.com';

  test('同源其他路径返回 true，页内锚点、当前页与站外链接返回 false', () => {
    assert.equal(isSameOriginPageHref('/office', origin, '/'), true);
    assert.equal(isSameOriginPageHref('/en/about', origin, '/about'), true);
    assert.equal(
      isSameOriginPageHref('/writing?category=tech', origin, '/writing', ''),
      true,
    );
    assert.equal(isSameOriginPageHref('#contact', origin, '/about'), false);
    assert.equal(isSameOriginPageHref('/about#who', origin, '/about'), false);
    assert.equal(
      isSameOriginPageHref('https://github.com/SongZihuan', origin, '/'),
      false,
    );
    assert.equal(
      isSameOriginPageHref('mailto:test@example.com', origin, '/'),
      false,
    );
    assert.equal(
      isSameOriginPageHref('javascript:void(0)', origin, '/'),
      false,
    );
  });
});

describe('跨页 sessionStorage 补发、防重复与存储容错', () => {
  test('同源整页跳转暂存队列到 sessionStorage，下一页按原始 timestamp 补发后清空', async () => {
    const storage = createMemoryStorage();
    const beaconCalls: Array<{ url: string; body: string }> = [];
    const page1 = setup('song-zh.com', {
      storage,
      beacon: (url, body) => {
        beaconCalls.push({ url, body });
        return true;
      },
      startClock: 10_000,
    });

    page1.analytics.trackPageview('/', '', 'https://song-zh.com');
    page1.analytics.track('office_entry_clicked', {
      from_path: '/',
      placement: 'home_hero',
      locale: 'zh',
    });
    assert.equal(page1.analytics.prepareSameOriginNavigation(), true);
    page1.analytics.handlePageHide();
    assert.equal(beaconCalls.length, 0);
    assert.equal(storage.data.has(SITE_PENDING_STORAGE_KEY), true);

    const page2 = setup('song-zh.com', {
      storage,
      startClock: 20_000,
    });
    page2.analytics.trackPageview('/office', '', 'https://song-zh.com');
    page2.analytics.start();
    await page2.flush();

    assert.deepEqual(
      page2.captured.map((item) => [item.event, item.timestamp.getTime()]),
      [
        ['$pageview', 10_000],
        ['office_entry_clicked', 10_001],
        ['$pageview', 20_000],
      ],
    );
    assert.equal(page2.captured[0]?.properties.$pathname, '/');
    assert.equal(page2.captured[1]?.properties.page_group, 'home');
    assert.equal(page2.captured[2]?.properties.$pathname, '/office');
    assert.equal(storage.data.has(SITE_PENDING_STORAGE_KEY), false);
  });

  test('过期或格式非法的 sessionStorage 条目会被丢弃，不影响合法条目补发', async () => {
    const storage = createMemoryStorage();
    storage.setItem(
      SITE_PENDING_STORAGE_KEY,
      JSON.stringify([
        {
          id: 'expired-1',
          name: 'locale_switched',
          properties: { from_locale: 'zh', to_locale: 'en', path: '/' },
          at: 1_000,
        },
        { bad: true },
        {
          id: 'fresh-1',
          name: 'locale_switched',
          properties: {
            locale: 'zh',
            page_group: 'projects',
            from_locale: 'zh',
            to_locale: 'en',
            path: '/projects',
          },
          at: 400_000,
        },
      ]),
    );

    const page2 = setup('song-zh.com', {
      storage,
      storageTtlMs: 300_000,
      startClock: 500_000,
    });
    page2.analytics.trackPageview('/en/projects', '', 'https://song-zh.com');
    page2.analytics.start();
    await page2.flush();

    assert.deepEqual(
      page2.captured.map((item) => [item.event, item.timestamp.getTime()]),
      [
        ['locale_switched', 400_000],
        ['$pageview', 500_000],
      ],
    );
    assert.equal(storage.data.has(SITE_PENDING_STORAGE_KEY), false);
  });

  test('sessionStorage 内容不是合法 JSON 时安全忽略并清理', async () => {
    const storage = createMemoryStorage();
    storage.setItem(SITE_PENDING_STORAGE_KEY, '{not-json');
    const page = setup('song-zh.com', { storage, startClock: 10_000 });
    page.analytics.trackPageview('/', '', 'https://song-zh.com');
    page.analytics.start();
    await page.flush();

    assert.equal(page.captured.length, 1);
    assert.equal(storage.data.has(SITE_PENDING_STORAGE_KEY), false);
  });

  test('防重复：点击同源链接暂存后未离页（SPA），本页 SDK 加载只上报一次', async () => {
    const storage = createMemoryStorage();
    const page = setup('song-zh.com', { storage, startClock: 10_000 });
    page.analytics.trackPageview('/', '', 'https://song-zh.com');
    page.analytics.track('locale_switched', {
      from_locale: 'zh',
      to_locale: 'en',
      path: '/',
    });
    page.analytics.prepareSameOriginNavigation();
    page.analytics.trackPageview('/en', '', 'https://song-zh.com');

    page.analytics.start();
    await page.flush();

    assert.deepEqual(
      page.captured.map((item) => item.event),
      ['$pageview', 'locale_switched', '$pageview'],
    );
    assert.equal(storage.data.has(SITE_PENDING_STORAGE_KEY), false);
  });

  test('防重复：SDK 已消费队列后卸载不再写 sessionStorage 也不发 beacon', async () => {
    const storage = createMemoryStorage();
    let beaconCount = 0;
    const page = setup('song-zh.com', {
      storage,
      beacon: () => {
        beaconCount += 1;
        return true;
      },
    });
    page.analytics.trackPageview('/', '', 'https://song-zh.com');
    page.analytics.start();
    await page.flush();
    assert.equal(page.captured.length, 1);

    assert.equal(page.analytics.prepareSameOriginNavigation(), false);
    assert.equal(page.analytics.flushBeacon(), false);
    page.analytics.handlePageHide();

    assert.equal(beaconCount, 0);
    assert.equal(storage.data.has(SITE_PENDING_STORAGE_KEY), false);
  });

  test('存储读写全部抛错时不崩溃，内存队列仍可补发，离页自动降级 beacon', async () => {
    const brokenStorage: StorageLike = {
      getItem: () => {
        throw new Error('blocked');
      },
      setItem: () => {
        throw new Error('quota');
      },
      removeItem: () => {
        throw new Error('blocked');
      },
    };
    const beaconCalls: string[] = [];
    const page1 = setup('song-zh.com', {
      storage: brokenStorage,
      beacon: (url) => {
        beaconCalls.push(url);
        return true;
      },
      getDistinctId: () => 'anon-1',
    });

    page1.analytics.trackPageview('/', '', 'https://song-zh.com');
    assert.equal(page1.analytics.prepareSameOriginNavigation(), false);
    page1.analytics.handlePageHide();
    assert.deepEqual(beaconCalls, [POSTHOG_BEACON_PATH]);

    const page2 = setup('song-zh.com', { storage: brokenStorage });
    page2.analytics.trackPageview('/about', '', 'https://song-zh.com');
    page2.analytics.start();
    await page2.flush();
    assert.equal(page2.captured.length, 1);
  });
});

describe('sendBeacon 兜底发送、fetch keepalive 回退与 distinct_id', () => {
  test('离站点击或 pagehide 通过 /hz/batch/ 发送完整字段并清空 sessionStorage 防重复', () => {
    const storage = createMemoryStorage();
    const sent: Array<{ url: string; body: string }> = [];
    const page = setup('song-zh.com', {
      storage,
      beacon: (url, body) => {
        sent.push({ url, body });
        return true;
      },
      getDistinctId: () => 'anon-visitor-1',
      startClock: 1_700_000_000_000,
    });

    page.analytics.trackPageview('/about', '', 'https://song-zh.com');
    page.analytics.track('outbound_clicked', {
      target: 'github_profile',
      placement: 'footer',
      href: 'https://github.com/SongZihuan',
      locale: 'zh',
    });
    assert.equal(page.analytics.flushBeacon(), true);
    // 紧接着文档卸载触发 pagehide，不应重复发送
    page.analytics.handlePageHide();

    assert.equal(sent.length, 1);
    assert.equal(sent[0]?.url, POSTHOG_BEACON_PATH);
    const payload = JSON.parse(sent[0]?.body ?? '{}') as {
      api_key: string;
      batch: Array<{
        event: string;
        distinct_id: string;
        timestamp: string;
        properties: Record<string, unknown>;
      }>;
    };
    assert.equal(payload.api_key, 'phc_test');
    assert.equal(payload.batch.length, 2);
    assert.equal(payload.batch[0]?.event, '$pageview');
    assert.equal(payload.batch[0]?.distinct_id, 'anon-visitor-1');
    assert.equal(
      payload.batch[0]?.timestamp,
      new Date(1_700_000_000_000).toISOString(),
    );
    assert.equal(payload.batch[0]?.properties.$process_person_profile, false);
    assert.equal(payload.batch[0]?.properties.locale, 'zh');
    assert.equal(payload.batch[0]?.properties.page_group, 'about');
    assert.equal(payload.batch[1]?.event, 'outbound_clicked');
    assert.equal(payload.batch[1]?.properties.target, 'github_profile');
    assert.equal(storage.data.has(SITE_PENDING_STORAGE_KEY), false);
  });

  test('sendBeacon 不可用或返回 false 时回退到 keepalive fetch，且使用 text/plain', async () => {
    const beaconPayloads: Array<{
      url: string;
      data: BodyInit | null | undefined;
    }> = [];
    const fetchCalls: Array<{ url: string; init: RequestInit | undefined }> =
      [];

    const transport1 = createBeaconTransport(
      {
        sendBeacon: (url, data) => {
          beaconPayloads.push({ url, data });
          return true;
        },
      },
      async () => ({ ok: true }),
    );
    assert.equal(transport1('/hz/batch/', '{"ok":1}'), true);
    assert.equal(beaconPayloads.length, 1);
    const beaconBlob = beaconPayloads[0]?.data;
    assert.equal(
      beaconBlob instanceof Blob && beaconBlob.type.startsWith('text/plain'),
      true,
    );

    const transport2 = createBeaconTransport(
      { sendBeacon: () => false },
      async (url, init) => {
        fetchCalls.push({ url, init });
        return { ok: true };
      },
    );
    const result = await transport2('/hz/batch/', '{"batch":[]}');
    assert.equal(result, true);
    assert.equal(fetchCalls.length, 1);
    assert.equal(fetchCalls[0]?.url, '/hz/batch/');
    assert.equal(fetchCalls[0]?.init?.method, 'POST');
    assert.equal(fetchCalls[0]?.init?.keepalive, true);
    assert.deepEqual(fetchCalls[0]?.init?.headers, {
      'Content-Type': 'text/plain',
    });

    const transport3 = createBeaconTransport(undefined, async () => {
      throw new Error('offline');
    });
    assert.equal(await transport3('/hz/batch/', '{}'), false);
  });

  test('sendBeacon 与 keepalive fetch 失败时不误清 sessionStorage，保留事件供下一页补发', async () => {
    const storage = createMemoryStorage();
    const page1 = setup('song-zh.com', {
      storage,
      beacon: () => false,
      getDistinctId: () => 'anon-2',
      startClock: 50_000,
    });
    page1.analytics.trackPageview('/', '', 'https://song-zh.com');
    assert.equal(page1.analytics.flushBeacon(), false);
    assert.equal(storage.data.has(SITE_PENDING_STORAGE_KEY), true);

    // 异步 keepalive fetch 返回 false 也不误清
    const pageAsync = setup('song-zh.com', {
      storage,
      beacon: async () => false,
      getDistinctId: () => 'anon-2',
      startClock: 51_000,
    });
    pageAsync.analytics.track('outbound_clicked', {
      target: 'x',
      placement: 'footer',
      href: 'https://x.com/songzihuan0630',
      locale: 'zh',
    });
    assert.equal(await pageAsync.analytics.flushBeacon(), false);
    assert.equal(storage.data.has(SITE_PENDING_STORAGE_KEY), true);

    const page2 = setup('song-zh.com', { storage, startClock: 60_000 });
    page2.analytics.start();
    await page2.flush();
    assert.deepEqual(
      page2.captured.map((item) => item.event),
      ['$pageview', 'outbound_clicked'],
    );
    assert.equal(storage.data.has(SITE_PENDING_STORAGE_KEY), false);
  });

  test('异步 keepalive fetch 成功前再次 pagehide 或加载 SDK 不重复发送，成功后清理存储', async () => {
    const storage = createMemoryStorage();
    let resolveFetch!: (ok: boolean) => void;
    let beaconCalls = 0;
    const page = setup('song-zh.com', {
      storage,
      beacon: () => {
        beaconCalls += 1;
        return new Promise<boolean>((resolve) => {
          resolveFetch = resolve;
        });
      },
      getDistinctId: () => 'anon-3',
      startClock: 70_000,
    });

    page.analytics.trackPageview('/', '', 'https://song-zh.com');
    page.analytics.prepareSameOriginNavigation();
    const inFlight = page.analytics.flushBeacon();
    page.analytics.handlePageHide();
    assert.equal(beaconCalls, 1);

    page.analytics.start();
    await page.flush();
    assert.equal(page.captured.length, 0);

    resolveFetch(true);
    assert.equal(await inFlight, true);
    assert.equal(storage.data.has(SITE_PENDING_STORAGE_KEY), false);
  });

  test('distinct_id 优先读 SDK 的 localStorage 与 cookie，缺失时生成并持久化兜底匿名 ID', () => {
    const token = 'phc_abc+1/2=';
    const key = posthogPersistenceKey(token);
    assert.equal(key, 'ph_phc_abcPL1SL2EQ_posthog');

    const localStorage = createMemoryStorage();
    localStorage.setItem(key, JSON.stringify({ distinct_id: 'sdk-ls-id' }));
    assert.equal(readSdkDistinctId(token, { localStorage }), 'sdk-ls-id');
    assert.equal(readBootstrapDistinctId(token, { localStorage }), null);

    const emptyStorage = createMemoryStorage();
    const cookie = `other=1; ${key}=${encodeURIComponent(
      JSON.stringify({ distinct_id: 'sdk-cookie-id' }),
    )}`;
    assert.equal(
      readSdkDistinctId(token, {
        localStorage: emptyStorage,
        getCookie: () => cookie,
      }),
      'sdk-cookie-id',
    );

    let mints = 0;
    const resolver = createDistinctIdResolver(token, {
      localStorage: emptyStorage,
      getCookie: () => '',
      randomId: () => `anon-generated-${++mints}`,
    });
    assert.equal(resolver(), 'anon-generated-1');
    assert.equal(resolver(), 'anon-generated-1');
    assert.equal(mints, 1);
    assert.equal(
      emptyStorage.getItem(POSTHOG_ANON_ID_STORAGE_KEY),
      'anon-generated-1',
    );
    assert.equal(
      readBootstrapDistinctId(token, { localStorage: emptyStorage }),
      'anon-generated-1',
    );
  });

  test('非生产域名与带端口访问既不写 sessionStorage 也不调用 beacon', () => {
    for (const [hostname, port] of [
      ['localhost', ''],
      ['pr-150-huansite-web-v2.songzihuan.workers.dev', ''],
      ['song-zh.com', '8799'],
    ] as const) {
      const storage = createMemoryStorage();
      let beaconCalls = 0;
      const { analytics } = setup(hostname, {
        port,
        storage,
        beacon: () => {
          beaconCalls += 1;
          return true;
        },
      });
      analytics.trackPageview('/', '', `https://${hostname}`);
      assert.equal(analytics.prepareSameOriginNavigation(), false);
      assert.equal(analytics.flushBeacon(), false);
      analytics.handlePageHide();
      assert.equal(storage.data.size, 0);
      assert.equal(beaconCalls, 0);
    }
  });
});
