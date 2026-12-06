import type { Context, Hono } from 'hono';
import { isJsonContentType, readLimitedText } from './body.ts';
import { type ChatFailure, fail } from './errors.ts';
import { CONNECT_TIMEOUT_MS } from './limits.ts';
import { type ChatMessage, parseChatRequest } from './messages.ts';
import { buildSystemPrompt } from './prompt.ts';
import { allowRequest, type RateLimiter } from './rate-limit.ts';
import {
  DEEPSEEK_URL,
  relayStream,
  type UpstreamFetch,
  upstreamBody,
  upstreamFailure,
} from './upstream.ts';

export type ChatBindings = {
  /** Worker secret。本地放 .dev.vars，不进仓库。 */
  DEEPSEEK_API_KEY?: string;
  /** wrangler.jsonc 的 ratelimits 绑定。缺失时不限流。 */
  RL_CHAT?: RateLimiter;
};

export type ChatEnv = { Bindings: ChatBindings };

export type ChatOptions = {
  /** 测试注入。默认是全局 fetch。 */
  fetch?: UpstreamFetch;
  systemPrompt?: string;
};

const SSE_HEADERS = {
  'content-type': 'text/event-stream; charset=utf-8',
  'cache-control': 'no-store',
  'x-accel-buffering': 'no',
};

type Parsed =
  | { ok: true; messages: ChatMessage[] }
  | { ok: false; error: ChatFailure };

async function readMessages(request: Request): Promise<Parsed> {
  if (!isJsonContentType(request.headers.get('content-type') ?? undefined)) {
    return { ok: false, error: 'unsupported_media_type' };
  }
  const body = await readLimitedText(request);
  if (!body.ok) return { ok: false, error: 'payload_too_large' };
  let value: unknown;
  try {
    value = JSON.parse(body.text);
  } catch {
    return { ok: false, error: 'invalid_json' };
  }
  return parseChatRequest(value);
}

async function relay(
  c: Context<ChatEnv>,
  key: string,
  body: string,
  upstreamFetch: UpstreamFetch,
): Promise<Response> {
  const abort = new AbortController();
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    abort.abort();
  }, CONNECT_TIMEOUT_MS);
  c.req.raw.signal?.addEventListener('abort', () => abort.abort());
  let upstream: Response;
  try {
    upstream = await upstreamFetch(DEEPSEEK_URL, {
      method: 'POST',
      headers: {
        authorization: `Bearer ${key}`,
        'content-type': 'application/json',
        accept: 'text/event-stream',
      },
      body,
      signal: abort.signal,
    });
  } catch {
    return fail(c, timedOut ? 'upstream_timeout' : 'upstream_error');
  } finally {
    clearTimeout(timer);
  }
  if (!upstream.ok || !upstream.body) {
    // 只记状态码。上游正文可能带账号信息，不写日志也不返回。
    console.error(`chat upstream status ${upstream.status}`);
    await upstream.body?.cancel().catch(() => {});
    return fail(c, upstreamFailure(upstream.status));
  }
  return new Response(relayStream(upstream.body, abort), {
    status: 200,
    headers: SSE_HEADERS,
  });
}

export function registerChat(
  app: Hono<ChatEnv>,
  options: ChatOptions = {},
): void {
  const upstreamFetch: UpstreamFetch =
    options.fetch ?? ((input, init) => fetch(input, init));
  const systemPrompt = options.systemPrompt ?? buildSystemPrompt();

  app.post('/api/chat', async (c) => {
    const key = c.env?.DEEPSEEK_API_KEY?.trim();
    if (!key) return fail(c, 'unavailable');
    const ip = c.req.header('cf-connecting-ip');
    if (!(await allowRequest(c.env?.RL_CHAT, ip))) {
      return fail(c, 'rate_limited');
    }
    const parsed = await readMessages(c.req.raw);
    if (!parsed.ok) return fail(c, parsed.error);
    const body = upstreamBody(systemPrompt, parsed.messages);
    return relay(c, key, body, upstreamFetch);
  });

  app.all('/api/chat', (c) => fail(c, 'method_not_allowed'));
}
