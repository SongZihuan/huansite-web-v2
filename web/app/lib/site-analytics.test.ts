import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { localeFromPathname } from './locale.ts';
import type { OfficeCaptureClient } from './office-analytics.ts';
import {
  classifyLinkClick,
  classifyOutboundTarget,
  createSiteAnalytics,
  type IdleScheduleWindow,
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

function setup(
  hostname: string,
  options: { failLoad?: boolean; port?: string } = {},
) {
  let clock = 1_000;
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
    load: async () => {
      loads += 1;
      if (options.failLoad) throw new Error('load failed');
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

  return { analytics, captured, registered, flush, loads: () => loads };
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
      sanitizeOutboundHref('mailto:songzh0630@gmail.com?subject=hi', origin),
      'mailto:redacted',
    );
    assert.equal(
      sanitizeOutboundHref('MAILTO:SongZH0630@gmail.com', origin),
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
      href: 'mailto:songzh0630@gmail.com?subject=hello',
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
