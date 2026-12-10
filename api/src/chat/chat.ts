import type { Context, Hono } from 'hono';
import { isJsonContentType, readLimitedText } from './body.ts';
import {
  parseDailyLimit,
  type QuotaDatabase,
  takeDailyQuota,
} from './daily-quota.ts';
import { type ChatFailure, fail } from './errors.ts';
import { CONNECT_TIMEOUT_MS, MAX_TOKENS } from './limits.ts';
import { type ChatMessage, parseChatRequest } from './messages.ts';
import { buildSystemPrompt } from './prompt.ts';
import type { ChatProvider, UpstreamFetch } from './provider.ts';
import { selectProvider } from './providers.ts';
import { allowRequest, type RateLimiter } from './rate-limit.ts';
import { relayStream } from './upstream.ts';

export type ChatBindings = {
  /** Worker secret。本地放 .dev.vars，不进仓库。 */
  DEEPSEEK_API_KEY?: string;
  /** 提供商 id，缺省是 deepseek。 */
  CHAT_PROVIDER?: string;
  /** 每个 UTC 日期全站最多放行的请求数，正整数字符串。缺失或不合法时用 1500。 */
  CHAT_DAILY_LIMIT?: string;
  /** wrangler.jsonc 的 ratelimits 绑定。缺失时不限流。 */
  RL_CHAT?: RateLimiter;
  /** wrangler.jsonc 的 d1_databases 绑定，存每日计数。缺失时不设每日上限。 */
  DB_CHAT?: QuotaDatabase;
};

export type ChatEnv = { Bindings: ChatBindings };

export type ChatOptions = {
  /** 测试注入。默认是全局 fetch。 */
  fetch?: UpstreamFetch;
  systemPrompt?: string;
  /** 测试注入当前时间，用来定 UTC 日期。 */
  now?: () => Date;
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
  provider: ChatProvider,
  system: string,
  history: readonly ChatMessage[],
): Promise<Response> {
  const abort = new AbortController();
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    abort.abort();
  }, CONNECT_TIMEOUT_MS);
  c.req.raw.signal?.addEventListener('abort', () => abort.abort());
  let opened: Awaited<ReturnType<ChatProvider['open']>>;
  try {
    opened = await provider.open({
      system,
      history,
      maxOutputTokens: MAX_TOKENS,
      signal: abort.signal,
    });
  } catch {
    return fail(c, timedOut ? 'upstream_timeout' : 'upstream_error');
  } finally {
    clearTimeout(timer);
  }
  if (!opened.ok) return fail(c, opened.error);
  return new Response(relayStream(opened.body, abort), {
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
  const now = options.now ?? (() => new Date());

  app.post('/api/chat', async (c) => {
    const provider = selectProvider(c.env, upstreamFetch);
    if (!provider) return fail(c, 'unavailable');
    const ip = c.req.header('cf-connecting-ip');
    if (!(await allowRequest(c.env?.RL_CHAT, ip))) {
      return fail(c, 'rate_limited');
    }
    const parsed = await readMessages(c.req.raw);
    if (!parsed.ok) return fail(c, parsed.error);
    // 放在校验之后：格式错误的请求不占每日名额。
    const quota = await takeDailyQuota(
      c.env?.DB_CHAT,
      parseDailyLimit(c.env?.CHAT_DAILY_LIMIT),
      now(),
    );
    if (quota === 'exceeded') return fail(c, 'daily_limit');
    if (quota === 'error') {
      console.error('chat daily quota unavailable');
      return fail(c, 'unavailable');
    }
    return relay(c, provider, systemPrompt, parsed.messages);
  });

  app.all('/api/chat', (c) => fail(c, 'method_not_allowed'));
}
