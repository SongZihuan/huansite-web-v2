import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import {
  SERVICE_WORKER_VERSION_TOKEN,
  writeServiceWorker,
} from './service-worker.ts';

const publicSw = fileURLToPath(new URL('../../public/sw.js', import.meta.url));
const publicManifest = fileURLToPath(
  new URL('../../public/site.webmanifest', import.meta.url),
);

type FakeRequest = {
  method: string;
  url: string;
  mode?: string;
};

type SwRuntime = {
  listeners: Record<string, (event: FakeEvent) => void>;
  caches: FakeCaches;
  fetchCalls: FakeRequest[];
  skipWaitingCalls: number;
  claimCalls: number;
};

type FakeEvent = {
  request: FakeRequest;
  respondWith?: (value: Promise<Response> | Response) => void;
  waitUntil?: (value: Promise<unknown>) => void;
  response?: Promise<Response> | Response;
  pending?: Promise<unknown>;
};

function cacheKey(request: FakeRequest | string): string {
  return typeof request === 'string' ? request : request.url;
}

class FakeCaches {
  stores = new Map<string, Map<string, Response>>();
  failOpen = false;
  failPut = false;

  async open(name: string) {
    if (this.failOpen) throw new Error('cache unavailable');
    const store = this.stores.get(name) ?? new Map<string, Response>();
    this.stores.set(name, store);
    return {
      match: async (request: FakeRequest | string) =>
        store.get(cacheKey(request)),
      put: async (request: FakeRequest | string, response: Response) => {
        if (this.failPut) throw new Error('quota');
        store.set(cacheKey(request), response);
      },
    };
  }

  async keys() {
    return [...this.stores.keys()];
  }

  async delete(name: string) {
    return this.stores.delete(name);
  }

  async match(request: FakeRequest | string) {
    for (const store of this.stores.values()) {
      const hit = store.get(cacheKey(request));
      if (hit) return hit;
    }
    return undefined;
  }
}

function loadWorker(options: {
  source: string;
  origin?: string;
  clientUrls?: string[];
  fetchImpl?: (request: FakeRequest) => Promise<Response>;
}): SwRuntime {
  const origin = options.origin ?? 'https://song-zh.com';
  const listeners: SwRuntime['listeners'] = {};
  const caches = new FakeCaches();
  const fetchCalls: FakeRequest[] = [];
  const runtime: SwRuntime = {
    listeners,
    caches,
    fetchCalls,
    skipWaitingCalls: 0,
    claimCalls: 0,
  };
  const selfObj = {
    location: { origin },
    addEventListener(type: string, listener: (event: FakeEvent) => void) {
      listeners[type] = listener;
    },
    skipWaiting() {
      runtime.skipWaitingCalls += 1;
      return Promise.resolve();
    },
    clients: {
      claim() {
        runtime.claimCalls += 1;
        return Promise.resolve();
      },
      matchAll() {
        return Promise.resolve(
          (options.clientUrls ?? []).map((url) => ({ url })),
        );
      },
    },
  };
  const context = vm.createContext({
    self: selfObj,
    caches,
    URL,
    Response,
    Headers,
    fetch: async (request: FakeRequest | string) => {
      const normalized =
        typeof request === 'string' ? { method: 'GET', url: request } : request;
      fetchCalls.push(normalized);
      if (options.fetchImpl) return options.fetchImpl(normalized);
      return new Response('network', { status: 200 });
    },
  });
  vm.runInContext(options.source, context);
  return runtime;
}

async function dispatchFetch(
  runtime: SwRuntime,
  request: FakeRequest,
): Promise<Response | undefined> {
  const event: FakeEvent = { request };
  event.respondWith = (value) => {
    event.response = value;
  };
  event.waitUntil = (value) => {
    event.pending = value;
  };
  runtime.listeners.fetch?.(event);
  if (event.pending) await event.pending;
  if (!event.response) return undefined;
  return await event.response;
}

function sourceWithVersion(version: string): string {
  return readFileSync(publicSw, 'utf8').replaceAll(
    SERVICE_WORKER_VERSION_TOKEN,
    version,
  );
}

describe('site.webmanifest', () => {
  test('保留代码小桓品牌名与现有主题色', () => {
    const manifest = JSON.parse(readFileSync(publicManifest, 'utf8')) as {
      name: string;
      short_name: string;
      theme_color: string;
      background_color: string;
    };
    assert.equal(manifest.name, '代码小桓');
    assert.equal(manifest.short_name, '代码小桓');
    assert.equal(manifest.theme_color, '#002f6c');
    assert.equal(manifest.background_color, '#ffffff');
  });

  test('包含 id、scope 与图标 purpose', () => {
    const manifest = JSON.parse(readFileSync(publicManifest, 'utf8')) as {
      id: string;
      scope: string;
      start_url: string;
      icons: { purpose?: string }[];
    };
    assert.equal(manifest.id, '/');
    assert.equal(manifest.scope, '/');
    assert.equal(manifest.start_url, '/');
    assert.equal(
      manifest.icons.every((icon) => icon.purpose === 'any'),
      true,
    );
  });
});

describe('构建写入 Service Worker', () => {
  test('把版本占位符换成构建版本，产物落在站点根目录', () => {
    const dir = mkdtempSync(join(tmpdir(), 'huansite-sw-'));
    try {
      mkdirSync(join(dir, '_h'));
      writeFileSync(join(dir, '_h', 'root-CYW2pLA0.js'), 'export {}');
      writeServiceWorker(dir);
      const built = readFileSync(join(dir, 'sw.js'), 'utf8');
      assert.equal(built.includes(SERVICE_WORKER_VERSION_TOKEN), false);
      assert.equal(built.includes("const VERSION = '"), true);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  test('哈希静态资源变化时版本标识跟着变', () => {
    const first = mkdtempSync(join(tmpdir(), 'huansite-sw-a-'));
    const second = mkdtempSync(join(tmpdir(), 'huansite-sw-b-'));
    try {
      mkdirSync(join(first, '_h'));
      mkdirSync(join(second, '_h'));
      writeFileSync(join(first, '_h', 'root-CYW2pLA0.js'), 'a');
      writeFileSync(join(second, '_h', 'root-AAAAAAAA.js'), 'b');
      writeServiceWorker(first);
      writeServiceWorker(second);
      const versionOf = (dir: string) => {
        const match = /const VERSION = '([^']+)'/.exec(
          readFileSync(join(dir, 'sw.js'), 'utf8'),
        );
        return match?.[1];
      };
      assert.notEqual(versionOf(first), versionOf(second));
      assert.equal(typeof versionOf(first), 'string');
    } finally {
      rmSync(first, { recursive: true, force: true });
      rmSync(second, { recursive: true, force: true });
    }
  });

  test('版本由 sw.js 正文与 /_h 文件列表哈希得到', () => {
    const dir = mkdtempSync(join(tmpdir(), 'huansite-sw-hash-'));
    try {
      mkdirSync(join(dir, '_h'));
      writeFileSync(join(dir, '_h', 'root-CYW2pLA0.js'), 'export {}');
      writeServiceWorker(dir);
      const source = readFileSync(publicSw, 'utf8');
      const expected = createHash('sha256')
        .update(source)
        .update('/_h/root-CYW2pLA0.js')
        .digest('base64url')
        .slice(0, 12);
      const built = readFileSync(join(dir, 'sw.js'), 'utf8');
      assert.equal(built.includes(`const VERSION = '${expected}'`), true);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});

describe('Service Worker 请求分流', () => {
  test('非 GET 请求不拦截', async () => {
    const runtime = loadWorker({ source: sourceWithVersion('testhash1234') });
    const response = await dispatchFetch(runtime, {
      method: 'POST',
      url: 'https://song-zh.com/about',
      mode: 'navigate',
    });
    assert.equal(response, undefined);
    assert.equal(runtime.fetchCalls.length, 0);
  });

  test('跨源请求不拦截', async () => {
    const runtime = loadWorker({ source: sourceWithVersion('testhash1234') });
    const response = await dispatchFetch(runtime, {
      method: 'GET',
      url: 'https://example.test/app.js',
    });
    assert.equal(response, undefined);
  });

  test('/api 请求不拦截', async () => {
    const runtime = loadWorker({ source: sourceWithVersion('testhash1234') });
    const response = await dispatchFetch(runtime, {
      method: 'GET',
      url: 'https://song-zh.com/api/health',
    });
    assert.equal(response, undefined);
  });

  test('/en/office 导航请求由 Service Worker 接管', async () => {
    const runtime = loadWorker({ source: sourceWithVersion('testhash1234') });
    const response = await dispatchFetch(runtime, {
      method: 'GET',
      url: 'https://song-zh.com/en/office',
      mode: 'navigate',
    });
    assert.notEqual(response, undefined);
  });

  for (const path of [
    '/opensource',
    '/opensource/',
    '/opensource/faq',
    '/opensource/security-policy',
    '/opensource/mit-license',
    '/contact',
    '/contact/',
    '/info/contact',
    '/profile',
    '/profile/',
    '/blog',
    '/blog/',
    '/blog/post/202508211315',
    '/blog/post/202508211315/',
    '/blog/post/202605061300/',
    '/blog/category/go',
    '/blog/category/go/',
    '/moments',
    '/moments/',
    '/moments/post/202610221130',
    '/moments/post/202610261200/',
  ]) {
    test(`${path} 请求不拦截，以便返回 301`, async () => {
      const runtime = loadWorker({ source: sourceWithVersion('testhash1234') });
      const response = await dispatchFetch(runtime, {
        method: 'GET',
        url: `https://song-zh.com${path}`,
        mode: 'navigate',
      });
      assert.equal(response, undefined);
    });
  }

  test('/hz 请求不拦截', async () => {
    const runtime = loadWorker({ source: sourceWithVersion('testhash1234') });
    const response = await dispatchFetch(runtime, {
      method: 'GET',
      url: 'https://song-zh.com/hz/e/',
    });
    assert.equal(response, undefined);
  });

  test('/cdn-cgi 请求不拦截', async () => {
    const runtime = loadWorker({ source: sourceWithVersion('testhash1234') });
    const response = await dispatchFetch(runtime, {
      method: 'GET',
      url: 'https://song-zh.com/cdn-cgi/trace',
    });
    assert.equal(response, undefined);
  });

  for (const path of ['/blog-xxx', '/moments-xxx']) {
    test(`${path} 不被旧版重定向放行规则跳过`, async () => {
      const runtime = loadWorker({
        source: sourceWithVersion('testhash1234'),
        fetchImpl: async () => new Response('not-found', { status: 404 }),
      });
      const response = await dispatchFetch(runtime, {
        method: 'GET',
        url: `https://song-zh.com${path}`,
        mode: 'navigate',
      });
      assert.notEqual(response, undefined);
      assert.equal(response?.status, 404);
    });
  }

  test('/_h 资源未命中时拉取网络并写入当前版本缓存', async () => {
    const runtime = loadWorker({
      source: sourceWithVersion('testhash1234'),
      fetchImpl: async () => new Response('asset', { status: 200 }),
    });
    const request = {
      method: 'GET',
      url: 'https://song-zh.com/_h/root-CYW2pLA0.js',
    };
    const response = await dispatchFetch(runtime, request);
    assert.equal(await response?.text(), 'asset');
    const cached = await runtime.caches.match(request);
    assert.equal(await cached?.text(), 'asset');
  });

  test('/_h 资源命中缓存时不再访问网络', async () => {
    const runtime = loadWorker({
      source: sourceWithVersion('testhash1234'),
      fetchImpl: async () => new Response('network', { status: 200 }),
    });
    const cache = await runtime.caches.open('huansite-testhash1234');
    const request = {
      method: 'GET',
      url: 'https://song-zh.com/_h/root-CYW2pLA0.js',
    };
    await cache.put(request, new Response('cached', { status: 200 }));
    const response = await dispatchFetch(runtime, request);
    assert.equal(await response?.text(), 'cached');
    assert.equal(runtime.fetchCalls.length, 0);
  });

  test('导航请求优先走网络并更新缓存', async () => {
    const runtime = loadWorker({
      source: sourceWithVersion('testhash1234'),
      fetchImpl: async () => new Response('fresh-page', { status: 200 }),
    });
    const request = {
      method: 'GET',
      url: 'https://song-zh.com/about',
      mode: 'navigate',
    };
    const cache = await runtime.caches.open('huansite-testhash1234');
    await cache.put(request, new Response('stale-page', { status: 200 }));
    const response = await dispatchFetch(runtime, request);
    assert.equal(await response?.text(), 'fresh-page');
    const cached = await runtime.caches.match(request);
    assert.equal(await cached?.text(), 'fresh-page');
  });

  test('导航断网时回退到该页缓存', async () => {
    const runtime = loadWorker({
      source: sourceWithVersion('testhash1234'),
      fetchImpl: async () => {
        throw new Error('offline');
      },
    });
    const request = {
      method: 'GET',
      url: 'https://song-zh.com/about',
      mode: 'navigate',
    };
    const cache = await runtime.caches.open('huansite-testhash1234');
    await cache.put(request, new Response('cached-page', { status: 200 }));
    const response = await dispatchFetch(runtime, request);
    assert.equal(await response?.text(), 'cached-page');
  });

  test('导航写入缓存失败时仍返回网络页面', async () => {
    const runtime = loadWorker({
      source: sourceWithVersion('testhash1234'),
      fetchImpl: async () => new Response('fresh-page', { status: 200 }),
    });
    runtime.caches.failPut = true;
    const response = await dispatchFetch(runtime, {
      method: 'GET',
      url: 'https://song-zh.com/about',
      mode: 'navigate',
    });
    assert.equal(await response?.text(), 'fresh-page');
  });

  test('/_h 打开缓存失败时仍返回网络资源', async () => {
    const runtime = loadWorker({
      source: sourceWithVersion('testhash1234'),
      fetchImpl: async () => new Response('asset', { status: 200 }),
    });
    runtime.caches.failOpen = true;
    const response = await dispatchFetch(runtime, {
      method: 'GET',
      url: 'https://song-zh.com/_h/root-CYW2pLA0.js',
    });
    assert.equal(await response?.text(), 'asset');
  });

  test('React Router 的 .data 请求会写入缓存', async () => {
    const runtime = loadWorker({
      source: sourceWithVersion('testhash1234'),
      fetchImpl: async (request) =>
        new Response(
          request.url.includes('.data') ? 'route-data' : 'about-html',
          {
            status: 200,
          },
        ),
    });
    const request = {
      method: 'GET',
      url: 'https://song-zh.com/about.data?_routes=routes/site-about',
    };
    const response = await dispatchFetch(runtime, request);
    assert.equal(await response?.text(), 'route-data');
    const cached = await runtime.caches.match('https://song-zh.com/about.data');
    assert.equal(await cached?.text(), 'route-data');
  });

  test('导航断网时尾斜杠地址先 301 到规范地址', async () => {
    const runtime = loadWorker({
      source: sourceWithVersion('testhash1234'),
      fetchImpl: async () => {
        throw new Error('offline');
      },
    });
    const response = await dispatchFetch(runtime, {
      method: 'GET',
      url: 'https://song-zh.com/about/',
      mode: 'navigate',
    });
    assert.equal(response?.status, 301);
    assert.equal(
      response?.headers.get('Location'),
      'https://song-zh.com/about',
    );
  });

  test('尾斜杠导航返回指向规范地址的 301', async () => {
    const runtime = loadWorker({
      source: sourceWithVersion('testhash1234'),
      fetchImpl: async () => new Response('about-html', { status: 200 }),
    });
    const response = await dispatchFetch(runtime, {
      method: 'GET',
      url: 'https://song-zh.com/about/?from=nav',
      mode: 'navigate',
    });
    assert.equal(response?.status, 301);
    assert.equal(
      response?.headers.get('Location'),
      'https://song-zh.com/about?from=nav',
    );
  });

  test('/index.html 导航返回指向 / 的 301', async () => {
    const runtime = loadWorker({
      source: sourceWithVersion('testhash1234'),
      fetchImpl: async () => new Response('home-html', { status: 200 }),
    });
    const response = await dispatchFetch(runtime, {
      method: 'GET',
      url: 'https://song-zh.com/index.html',
      mode: 'navigate',
    });
    assert.equal(response?.status, 301);
    assert.equal(response?.headers.get('Location'), 'https://song-zh.com/');
  });

  test('尾斜杠导航缓存的是未跟随跳转的规范页面', async () => {
    const runtime = loadWorker({
      source: sourceWithVersion('testhash1234'),
      fetchImpl: async (request) => {
        if (request.url.endsWith('/about/')) {
          const redirected = new Response('about-html', { status: 200 });
          Object.defineProperty(redirected, 'redirected', { value: true });
          return redirected;
        }
        return new Response('about-html', { status: 200 });
      },
    });
    const redirect = await dispatchFetch(runtime, {
      method: 'GET',
      url: 'https://song-zh.com/about/',
      mode: 'navigate',
    });
    assert.equal(redirect?.status, 301);
    const response = await dispatchFetch(runtime, {
      method: 'GET',
      url: 'https://song-zh.com/about',
      mode: 'navigate',
    });
    assert.equal(response?.redirected, false);
    const cached = await runtime.caches.match('https://song-zh.com/about');
    assert.equal(cached?.redirected, false);
  });

  test('.data 请求断网时忽略查询参数命中缓存', async () => {
    const runtime = loadWorker({
      source: sourceWithVersion('testhash1234'),
      fetchImpl: async () => {
        throw new Error('offline');
      },
    });
    const cache = await runtime.caches.open('huansite-testhash1234');
    await cache.put(
      'https://song-zh.com/about.data',
      new Response('route-data', { status: 200 }),
    );
    const response = await dispatchFetch(runtime, {
      method: 'GET',
      url: 'https://song-zh.com/about.data?_routes=routes/site-about',
    });
    assert.equal(await response?.text(), 'route-data');
  });

  test('导航断网且该页从未缓存时返回离线提示页', async () => {
    const runtime = loadWorker({
      source: sourceWithVersion('testhash1234'),
      fetchImpl: async () => {
        throw new Error('offline');
      },
    });
    const response = await dispatchFetch(runtime, {
      method: 'GET',
      url: 'https://song-zh.com/about',
      mode: 'navigate',
    });
    const html = await response?.text();
    assert.equal(response?.status, 503);
    assert.equal(html?.includes('当前离线'), true);
    assert.equal(html?.includes('<script'), false);
  });
});

describe('Service Worker 生命周期', () => {
  test('install 调用 skipWaiting', async () => {
    const runtime = loadWorker({ source: sourceWithVersion('testhash1234') });
    const event: FakeEvent = { request: { method: 'GET', url: '/' } };
    event.waitUntil = (value) => {
      event.pending = value;
    };
    runtime.listeners.install?.(event);
    await event.pending;
    assert.equal(runtime.skipWaitingCalls, 1);
  });

  test('activate 删除旧版本缓存并 claim 客户端', async () => {
    const runtime = loadWorker({ source: sourceWithVersion('testhash1234') });
    await runtime.caches.open('huansite-oldversion');
    await runtime.caches.open('huansite-testhash1234');
    const event: FakeEvent = { request: { method: 'GET', url: '/' } };
    event.waitUntil = (value) => {
      event.pending = value;
    };
    runtime.listeners.activate?.(event);
    await event.pending;
    assert.deepEqual(await runtime.caches.keys(), ['huansite-testhash1234']);
    assert.equal(runtime.claimCalls, 1);
  });

  test('activate 把当前窗口页面写入缓存', async () => {
    const runtime = loadWorker({
      source: sourceWithVersion('testhash1234'),
      clientUrls: ['https://song-zh.com/about'],
      fetchImpl: async () => new Response('about-html', { status: 200 }),
    });
    const event: FakeEvent = { request: { method: 'GET', url: '/' } };
    event.waitUntil = (value) => {
      event.pending = value;
    };
    runtime.listeners.activate?.(event);
    await event.pending;
    let cached = await runtime.caches.match('https://song-zh.com/about');
    for (let i = 0; i < 10 && !cached; i += 1) {
      await Promise.resolve();
      cached = await runtime.caches.match('https://song-zh.com/about');
    }
    assert.equal(await cached?.text(), 'about-html');
  });

  test('activate 不等待当前页面预缓存完成', async () => {
    let release: (() => void) | undefined;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    const runtime = loadWorker({
      source: sourceWithVersion('testhash1234'),
      clientUrls: ['https://song-zh.com/about'],
      fetchImpl: async () => {
        await gate;
        return new Response('about-html', { status: 200 });
      },
    });
    const event: FakeEvent = { request: { method: 'GET', url: '/' } };
    event.waitUntil = (value) => {
      event.pending = value;
    };
    runtime.listeners.activate?.(event);
    let finished = false;
    void Promise.resolve(event.pending).then(() => {
      finished = true;
    });
    await new Promise((resolve) => setTimeout(resolve, 20));
    assert.equal(finished, true);
    release?.();
  });
});
