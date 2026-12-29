/* 轻量 Service Worker：/_h 哈希资源 Cache First，页面与路由数据 Network First。 */
const VERSION = '__SW_VERSION__';
const CACHE = `huansite-${VERSION}`;

function cacheName() {
  return CACHE;
}

const LEGACY_REDIRECT_PATHS = new Set([
  '/opensource',
  '/opensource/',
  '/opensource/faq',
  '/opensource/faq/',
  '/opensource/security-policy',
  '/opensource/security-policy/',
  '/opensource/mit-license',
  '/opensource/mit-license/',
  '/contact',
  '/contact/',
  '/info/contact',
  '/info/contact/',
  '/profile',
  '/profile/',
]);

function bypassPath(pathname) {
  return (
    pathname === '/api' ||
    pathname.startsWith('/api/') ||
    pathname === '/hz' ||
    pathname.startsWith('/hz/') ||
    pathname === '/cdn-cgi' ||
    pathname.startsWith('/cdn-cgi/') ||
    pathname === '/en/office' ||
    pathname.startsWith('/en/office/') ||
    pathname === '/blog' ||
    pathname.startsWith('/blog/') ||
    pathname === '/moments' ||
    pathname.startsWith('/moments/') ||
    LEGACY_REDIRECT_PATHS.has(pathname)
  );
}

function shouldBypass(request) {
  if (request.method !== 'GET') return true;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return true;
  return bypassPath(url.pathname);
}

function pageCacheUrl(urlString) {
  const url = new URL(urlString);
  let path = url.pathname;
  if (path === '/index.html') path = '/';
  else if (path.length > 1 && path.endsWith('/')) path = path.slice(0, -1);
  return `${url.origin}${path}`;
}

function canonicalNavigateUrl(urlString) {
  const url = new URL(urlString);
  return `${pageCacheUrl(urlString)}${url.search}`;
}

function needsCanonicalRedirect(urlString) {
  const url = new URL(urlString);
  return pageCacheUrl(urlString) !== `${url.origin}${url.pathname}`;
}

function dataCacheUrl(urlString) {
  const url = new URL(urlString);
  return `${url.origin}${url.pathname}`;
}

function pagePathFromData(pathname) {
  if (pathname === '/_.data') return '/';
  if (pathname.endsWith('/_.data')) return pathname.slice(0, -'/_.data'.length);
  if (pathname.endsWith('.data')) return pathname.slice(0, -'.data'.length);
  return null;
}

function isPagePath(pathname) {
  if (pathname.endsWith('.data')) return false;
  const name = pathname.slice(pathname.lastIndexOf('/') + 1);
  return name === '' || !name.includes('.');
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

async function matchSafe(key) {
  try {
    const cache = await caches.open(cacheName());
    return await cache.match(key);
  } catch {
    return undefined;
  }
}

async function putSafe(key, response) {
  try {
    const cache = await caches.open(cacheName());
    await cache.put(key, response);
  } catch {
    // 缓存失败不影响已经成功的网络响应。
  }
}

async function cacheFirst(request) {
  const hit = await matchSafe(request);
  if (hit) return hit;
  const response = await fetch(request);
  if (response.ok) await putSafe(request, response.clone());
  return response;
}

async function networkFirst(request, key, fetchUrl) {
  try {
    const response = await fetch(fetchUrl ?? request);
    if (response.ok && !response.redirected) {
      await putSafe(key, response.clone());
    }
    return response;
  } catch {
    const hit = await matchSafe(key);
    if (hit) return hit;
    if (request.mode === 'navigate') return offlineResponse();
    throw new Error('offline');
  }
}

async function cachePage(url) {
  try {
    const key = pageCacheUrl(url);
    const response = await fetch(key);
    if (response.ok && !response.redirected) {
      await putSafe(key, response.clone());
    }
  } catch {
    // 预缓存失败时留给后续导航再写入。
  }
}

async function cacheOpenClients() {
  const windows = await self.clients.matchAll({
    type: 'window',
    includeUncontrolled: true,
  });
  await Promise.all(windows.map((client) => cachePage(client.url)));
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
  void cacheOpenClients();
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
  if (path.endsWith('.data')) {
    event.respondWith(networkFirst(request, dataCacheUrl(request.url)));
    const pagePath = pagePathFromData(path);
    if (pagePath) {
      event.waitUntil(cachePage(`${self.location.origin}${pagePath}`));
    }
    return;
  }
  if (request.mode === 'navigate' || isPagePath(path)) {
    if (needsCanonicalRedirect(request.url)) {
      event.respondWith(
        Response.redirect(canonicalNavigateUrl(request.url), 301),
      );
      return;
    }
    const key = pageCacheUrl(request.url);
    event.respondWith(networkFirst(request, key, key));
  }
});
