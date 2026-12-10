import type {
  ChatProvider,
  ProviderFailure,
  ProviderRequest,
  UpstreamFetch,
} from './provider.ts';

/**
 * DeepSeek 官方 OpenAI 兼容接口（https://api-docs.deepseek.com）：
 * base 是 https://api.deepseek.com，对话补全路径是 /chat/completions。
 */
export const DEEPSEEK_URL = 'https://api.deepseek.com/chat/completions';

/**
 * deepseek-flash：2026-12 官方文档里的低价对话模型（由 DeepSeek-V4.1-Flash 提供）。
 * 它默认开思考模式，这里用 thinking: disabled 直接出回答。
 * 旧名 deepseek-chat 不再出现在文档里。上线前到上面的文档再确认一次模型名。
 */
export const DEEPSEEK_MODEL = 'deepseek-flash';

export function deepseekBody(request: ProviderRequest): string {
  return JSON.stringify({
    model: DEEPSEEK_MODEL,
    messages: [{ role: 'system', content: request.system }, ...request.history],
    stream: true,
    max_tokens: request.maxOutputTokens,
    temperature: 0.7,
    thinking: { type: 'disabled' },
  });
}

/** 上游非 2xx 时的失败类型。密钥无效或余额不足按「暂时不可用」处理。 */
export function deepseekFailure(status: number): ProviderFailure {
  if (status === 401 || status === 402 || status === 403) return 'unavailable';
  if (status === 504 || status === 408) return 'upstream_timeout';
  return 'upstream_error';
}

export function createDeepSeekProvider(options: {
  apiKey: string;
  fetch: UpstreamFetch;
}): ChatProvider {
  return {
    id: 'deepseek',
    async open(request) {
      const upstream = await options.fetch(DEEPSEEK_URL, {
        method: 'POST',
        headers: {
          authorization: `Bearer ${options.apiKey}`,
          'content-type': 'application/json',
          accept: 'text/event-stream',
        },
        body: deepseekBody(request),
        signal: request.signal,
      });
      if (!upstream.ok || !upstream.body) {
        // 只记状态码。上游正文可能带账号信息，不写日志也不返回。
        console.error(`chat deepseek upstream status ${upstream.status}`);
        await upstream.body?.cancel().catch(() => {});
        return { ok: false, error: deepseekFailure(upstream.status) };
      }
      return { ok: true, body: upstream.body };
    },
  };
}
