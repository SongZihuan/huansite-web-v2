import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import config from '@huansite/config' with { type: 'json' };
import {
  type AnalyticsDocument,
  type AnalyticsEnv,
  type AnalyticsWindow,
  GA_IDLE_TIMEOUT_MS,
  type GtagScriptElement,
  gtagScriptSrc,
  injectGoogleAnalytics,
  isProductionAnalyticsHost,
  scheduleGoogleAnalytics,
} from './analytics.ts';

function createFakeEnv(options: {
  hostname: string;
  port?: string;
  readyState?: string;
  withIdleCallback?: boolean;
}) {
  const scripts: GtagScriptElement[] = [];
  const loadListeners = new Set<() => void>();
  const idleCallbacks = new Map<
    number,
    { fn: () => void; timeout: number | undefined }
  >();
  const timeoutCallbacks = new Map<number, () => void>();
  let nextHandle = 1;

  const win: AnalyticsWindow = {
    location: { hostname: options.hostname, port: options.port ?? '' },
    addEventListener(type, listener) {
      if (type === 'load') loadListeners.add(listener);
    },
    removeEventListener(type, listener) {
      if (type === 'load') loadListeners.delete(listener);
    },
    setTimeout(callback) {
      const id = nextHandle++;
      timeoutCallbacks.set(id, callback);
      return id;
    },
    clearTimeout(handle) {
      timeoutCallbacks.delete(handle);
    },
  };

  if (options.withIdleCallback !== false) {
    win.requestIdleCallback = (callback, opts) => {
      const id = nextHandle++;
      idleCallbacks.set(id, { fn: callback, timeout: opts?.timeout });
      return id;
    };
    win.cancelIdleCallback = (handle) => {
      idleCallbacks.delete(handle);
    };
  }

  const doc: AnalyticsDocument = {
    readyState: options.readyState ?? 'loading',
    head: {
      appendChild(node) {
        scripts.push(node);
        return node;
      },
    },
    documentElement: null,
    createElement() {
      return { async: false, src: '' };
    },
    querySelector(selector) {
      return scripts.find((s) => selector === `script[src="${s.src}"]`) ?? null;
    },
  };

  const env: AnalyticsEnv = {
    window: win,
    document: doc,
    now: () => new Date('2026-12-10T00:00:00.000Z'),
  };

  return {
    env,
    win,
    scripts,
    loadListeners,
    idleCallbacks,
    timeoutCallbacks,
    triggerLoad() {
      for (const listener of [...loadListeners]) {
        loadListeners.delete(listener);
        listener();
      }
    },
    flushIdle() {
      for (const [id, entry] of [...idleCallbacks]) {
        idleCallbacks.delete(id);
        entry.fn();
      }
    },
    flushTimeouts() {
      for (const [id, fn] of [...timeoutCallbacks]) {
        timeoutCallbacks.delete(id);
        fn();
      }
    },
  };
}

describe('GA4 生产域名判定', () => {
  test('song-zh.com 与 www.song-zh.com 判定为生产域名', () => {
    assert.equal(isProductionAnalyticsHost('song-zh.com'), true);
    assert.equal(isProductionAnalyticsHost('www.song-zh.com'), true);
    assert.equal(isProductionAnalyticsHost('SONG-ZH.COM'), true);
  });

  test('生产域名带非默认端口时判定为非生产域名', () => {
    assert.equal(isProductionAnalyticsHost('song-zh.com', '8799'), false);
    assert.equal(isProductionAnalyticsHost('www.song-zh.com', '8799'), false);
  });

  test('预览域名、本地地址与伪造域名一律判定为非生产域名', () => {
    for (const host of [
      'pr-36-huansite-web-v2.songzihuan.workers.dev',
      'main-huansite-web-v2.songzihuan.workers.dev',
      'localhost',
      '127.0.0.1',
      'song-zh.com.evil.com',
      'evil-song-zh.com',
      'song-zh.com.',
      '',
    ]) {
      assert.equal(isProductionAnalyticsHost(host), false, host);
    }
  });
});

describe('GA4 空闲加载调度与注入', () => {
  test('非生产域名不注册监听也不插入脚本', () => {
    for (const hostname of [
      'localhost',
      'pr-36-huansite-web-v2.songzihuan.workers.dev',
    ]) {
      const fake = createFakeEnv({ hostname, readyState: 'complete' });
      scheduleGoogleAnalytics(config.site.gaMeasurementId, fake.env);
      fake.flushIdle();
      fake.flushTimeouts();
      assert.equal(fake.scripts.length, 0, hostname);
      assert.equal(fake.win.dataLayer, undefined, hostname);
    }
  });

  test('生产域名带端口时不调度或插入 GA4 脚本', () => {
    for (const hostname of ['song-zh.com', 'www.song-zh.com']) {
      const fake = createFakeEnv({
        hostname,
        port: '8799',
        readyState: 'complete',
      });
      scheduleGoogleAnalytics(config.site.gaMeasurementId, fake.env);
      fake.flushIdle();
      fake.flushTimeouts();
      assert.equal(fake.scripts.length, 0, hostname);
      assert.equal(fake.win.dataLayer, undefined, hostname);
    }
  });

  test('生产域名等待 load 并在空闲回调后仅插入一次 gtag 脚本且只调用一次 config', () => {
    const id = config.site.gaMeasurementId;
    const fake = createFakeEnv({
      hostname: 'song-zh.com',
      readyState: 'loading',
    });

    scheduleGoogleAnalytics(id, fake.env);
    assert.equal(fake.loadListeners.size, 1);
    assert.equal(fake.idleCallbacks.size, 0);
    assert.equal(fake.scripts.length, 0);

    fake.triggerLoad();
    assert.equal(fake.idleCallbacks.size, 1);
    const [scheduled] = [...fake.idleCallbacks.values()];
    assert.equal(scheduled?.timeout, GA_IDLE_TIMEOUT_MS);
    assert.equal(fake.scripts.length, 0);

    fake.flushIdle();
    assert.equal(fake.scripts.length, 1);
    assert.equal(fake.scripts[0]?.async, true);
    assert.equal(fake.scripts[0]?.src, gtagScriptSrc(id));

    const entries = (fake.win.dataLayer ?? []).map((entry) =>
      Array.from(entry as ArrayLike<unknown>),
    );
    assert.equal(entries.length, 3);
    assert.deepEqual(entries[0], [
      'consent',
      'default',
      {
        ad_storage: 'denied',
        ad_user_data: 'denied',
        ad_personalization: 'denied',
        analytics_storage: 'granted',
      },
    ]);
    assert.equal(entries[1]?.[0], 'js');
    assert.equal(entries[1]?.[1] instanceof Date, true);
    assert.deepEqual(entries[2], [
      'config',
      id,
      {
        allow_google_signals: false,
        allow_ad_personalization_signals: false,
      },
    ]);
    assert.equal(
      Object.prototype.toString.call(fake.win.dataLayer?.[1]),
      '[object Arguments]',
    );
  });

  test('readyState 已为 complete 时直接进入空闲调度，且重复调用不会重复插入或重复 config', () => {
    const id = config.site.gaMeasurementId;
    const fake = createFakeEnv({
      hostname: 'www.song-zh.com',
      readyState: 'complete',
    });

    scheduleGoogleAnalytics(id, fake.env);
    scheduleGoogleAnalytics(id, fake.env);
    fake.flushIdle();
    injectGoogleAnalytics(id, fake.env);

    assert.equal(fake.scripts.length, 1);
    const configCalls = (fake.win.dataLayer ?? [])
      .map((entry) => Array.from(entry as ArrayLike<unknown>))
      .filter((args) => args[0] === 'config');
    assert.equal(configCalls.length, 1);
  });

  test('不支持 requestIdleCallback 时降级使用 setTimeout', () => {
    const id = config.site.gaMeasurementId;
    const fake = createFakeEnv({
      hostname: 'song-zh.com',
      readyState: 'complete',
      withIdleCallback: false,
    });

    scheduleGoogleAnalytics(id, fake.env);
    assert.equal(fake.timeoutCallbacks.size, 1);
    assert.equal(fake.scripts.length, 0);

    fake.flushTimeouts();
    assert.equal(fake.scripts.length, 1);
  });

  test('空闲回调执行前清理会取消加载，不插入脚本', () => {
    const id = config.site.gaMeasurementId;
    const fake = createFakeEnv({
      hostname: 'song-zh.com',
      readyState: 'loading',
    });

    const cleanup = scheduleGoogleAnalytics(id, fake.env);
    fake.triggerLoad();
    assert.equal(fake.idleCallbacks.size, 1);

    cleanup();
    assert.equal(fake.idleCallbacks.size, 0);
    fake.flushIdle();
    assert.equal(fake.scripts.length, 0);
  });
});
