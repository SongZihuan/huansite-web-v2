/* 轻量 Service Worker：/_h 哈希资源 Cache First，页面导航 Network First。 */
const VERSION = '__SW_VERSION__';
const CACHE = `huansite-${VERSION}`;

function cacheName() {
  return CACHE;
}

function bypassPath(pathname) {
  return (
    pathname === '/api' ||
    pathname.startsWith('/api/') ||
    pathname === '/hz' ||
    pathname.startsWith('/hz/') ||
    pathname === '/cdn-cgi' ||
    pathname.startsWith('/cdn-cgi/')
  );
}

function shouldBypass(request) {
  if (request.method !== 'GET') return true;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return true;
  return bypassPath(url.pathname);
}

function offlineResponse() {
  const html = `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>当前离线</title>
</head>
<body>
<h1>当前离线</h1>
<p>网络不可用，且此页尚未缓存。请恢复网络后重试。</p>
</body>
</html>`;
  return new Response(html, {
    status: 503,
    headers: { 'Content-Type': 'text/html; charset=utf-8' },
  });
}

async function cacheFirst(request) {
  const cache = await caches.open(cacheName());
  const hit = await cache.match(request);
  if (hit) return hit;
  const response = await fetch(request);
  if (response.ok) await cache.put(request, response.clone());
  return response;
}

async function networkFirst(request) {
  try {
    const response = await fetch(request);
    if (response.ok) {
      const cache = await caches.open(cacheName());
      await cache.put(request, response.clone());
    }
    return response;
  } catch {
    const cache = await caches.open(cacheName());
    const hit = await cache.match(request);
    return hit ?? offlineResponse();
  }
}

async function activateWorker() {
  const keep = cacheName();
  const names = await caches.keys();
  await Promise.all(
    names
      .filter((name) => name.startsWith('huansite-') && name !== keep)
      .map((name) => caches.delete(name)),
  );
  await self.clients.claim();
}

self.addEventListener('install', (event) => {
  event.waitUntil(self.skipWaiting());
});

self.addEventListener('activate', (event) => {
  event.waitUntil(activateWorker());
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (shouldBypass(request)) return;
  const path = new URL(request.url).pathname;
  if (path.startsWith('/_h/')) {
    event.respondWith(cacheFirst(request));
    return;
  }
  if (request.mode === 'navigate') {
    event.respondWith(networkFirst(request));
  }
});
