import type { ChatFailure } from './errors.ts';
import type { ChatMessage } from './messages.ts';

/** 提供商调用上游用的 fetch。测试注入，默认是全局 fetch。 */
export type UpstreamFetch = (
  input: string,
  init: RequestInit,
) => Promise<Response>;

export type ProviderRequest = {
  readonly system: string;
  readonly history: readonly ChatMessage[];
  readonly maxOutputTokens: number;
  readonly signal: AbortSignal;
};

/** 提供商能报告的失败，是 ChatFailure 的子集，不带上游原文。 */
export type ProviderFailure = Extract<
  ChatFailure,
  'unavailable' | 'upstream_error' | 'upstream_timeout'
>;

export type ProviderOpen =
  | { readonly ok: true; readonly body: ReadableStream<Uint8Array> }
  | { readonly ok: false; readonly error: ProviderFailure };

/**
 * 对话提供商。open 发出流式请求，成功时交出上游的 SSE 字节流（OpenAI 兼容的
 * chat.completion.chunk，由 upstream.ts 统一转成本站事件）。上游返回非 2xx 时
 * 返回 { ok: false }；网络出错或被 signal 中止时 reject，由调用方区分超时。
 */
export type ChatProvider = {
  readonly id: string;
  open(request: ProviderRequest): Promise<ProviderOpen>;
};
