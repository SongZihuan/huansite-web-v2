import type { Env, Hono } from 'hono';

/** 前端 api_host 是「站点源 + 这个前缀」。 */
export const POSTHOG_PROXY_PREFIX = '/hz';

/** US Cloud 的事件采集地址。 */
export const POSTHOG_EVENT_HOST = 'us.i.posthog.com';

/** US Cloud 的静态资源与项目配置地址。 */
export const POSTHOG_ASSET_HOST = 'us-assets.i.posthog.com';

/** 单个请求体上限。一批事件远小于此值。 */
export const MAX_PROXY_BODY_BYTES = 1_000_000;

const UPSTREAM_TIMEOUT_MS = 10_000;

const ASSET_PREFIXES: readonly string[] = ['/static/', '/array/'];
const EVENT_PREFIXES: readonly string[] = [
  '/e/',
  '/i/v0/e/',
  '/batch/',
  '/capture/',
  '/flags/',
];
const ALLOWED_METHODS: readonly string[] = ['GET', 'HEAD', 'POST', 'OPTIONS'];

export type PosthogProxyOptions = {
  /** 上游请求函数，默认用全局 fetch。 */
  readonly fetch?: (input: string, init: RequestInit) => Promise<Response>;
};

/** 去掉 /hz 前缀后的路径对应的上游主机；不在白名单里返回 null。 */
export function resolvePosthogTarget(upstreamPath: string): string | null {
  if (ASSET_PREFIXES.some((prefix) => upstreamPath.startsWith(prefix))) {
    return POSTHOG_ASSET_HOST;
  }
  if (EVENT_PREFIXES.some((prefix) => upstreamPath.startsWith(prefix))) {
    return POSTHOG_EVENT_HOST;
  }
  return null;
}

function json(status: number, error: string): Response {
  return Response.json({ error }, { status });
}

function upstreamHeaders(request: Request): Headers {
  const headers = new Headers(request.headers);
  headers.delete('cookie');
  headers.delete('host');
  const ip = request.headers.get('cf-connecting-ip');
  if (ip) headers.set('x-forwarded-for', ip);
  return headers;
}

async function forward(
  request: Request,
  options: PosthogProxyOptions,
): Promise<Response> {
  if (!ALLOWED_METHODS.includes(request.method)) {
    return Response.json(
      { error: 'method_not_allowed' },
      { status: 405, headers: { allow: ALLOWED_METHODS.join(', ') } },
    );
  }
  const url = new URL(request.url);
  const upstreamPath = url.pathname.slice(POSTHOG_PROXY_PREFIX.length);
  const host = resolvePosthogTarget(upstreamPath);
  if (!host) return json(404, 'not_found');

  const hasBody = request.method === 'POST';
  const body = hasBody ? await request.arrayBuffer() : undefined;
  if (body && body.byteLength > MAX_PROXY_BODY_BYTES) {
    return json(413, 'too_large');
  }

  const doFetch = options.fetch ?? ((input, init) => fetch(input, init));
  try {
    const upstream = await doFetch(
      `https://${host}${upstreamPath}${url.search}`,
      {
        method: request.method,
        headers: upstreamHeaders(request),
        body,
        redirect: 'manual',
        signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
      },
    );
    const response = new Response(upstream.body, upstream);
    response.headers.delete('set-cookie');
    return response;
  } catch {
    return json(502, 'upstream');
  }
}

/** 注册 /hz/*，把 PostHog 的采集请求同域转发出去。 */
export function registerPosthogProxy<E extends Env>(
  app: Hono<E>,
  options: PosthogProxyOptions = {},
): void {
  app.all(`${POSTHOG_PROXY_PREFIX}/*`, (c) => forward(c.req.raw, options));
}
