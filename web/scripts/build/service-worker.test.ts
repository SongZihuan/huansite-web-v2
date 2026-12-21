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

class FakeCaches {
  stores = new Map<string, Map<string, Response>>();

  async open(name: string) {
    const store = this.stores.get(name) ?? new Map<string, Response>();
    this.stores.set(name, store);
    return {
      match: async (request: FakeRequest) => store.get(request.url),
      put: async (request: FakeRequest, response: Response) => {
        store.set(request.url, response);
      },
    };
  }

  async keys() {
    return [...this.stores.keys()];
  }

  async delete(name: string) {
    return this.stores.delete(name);
  }

  async match(request: FakeRequest) {
    for (const store of this.stores.values()) {
      const hit = store.get(request.url);
      if (hit) return hit;
    }
    return undefined;
  }
}

function loadWorker(options: {
  source: string;
  origin?: string;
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
    },
  };
  const context = vm.createContext({
    self: selfObj,
    caches,
    URL,
    Response,
    Headers,
    fetch: async (request: FakeRequest) => {
      fetchCalls.push(request);
      if (options.fetchImpl) return options.fetchImpl(request);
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
  runtime.listeners.fetch?.(event);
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
});
