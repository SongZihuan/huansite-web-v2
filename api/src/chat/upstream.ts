import type { ChatFailure } from './errors.ts';
import { IDLE_TIMEOUT_MS, MAX_TOKENS } from './limits.ts';
import type { ChatMessage } from './messages.ts';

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

export type UpstreamFetch = (
  input: string,
  init: RequestInit,
) => Promise<Response>;

export function upstreamBody(
  systemPrompt: string,
  history: readonly ChatMessage[],
): string {
  return JSON.stringify({
    model: DEEPSEEK_MODEL,
    messages: [{ role: 'system', content: systemPrompt }, ...history],
    stream: true,
    max_tokens: MAX_TOKENS,
    temperature: 0.7,
    thinking: { type: 'disabled' },
  });
}

/** 上游非 2xx 时给访客的错误。密钥无效或余额不足按「暂时不可用」处理。 */
export function upstreamFailure(status: number): ChatFailure {
  if (status === 401 || status === 402 || status === 403) return 'unavailable';
  if (status === 504 || status === 408) return 'upstream_timeout';
  return 'upstream_error';
}

/** 本站发给前端的事件，一行一个 `data: <json>`，空行分隔。 */
export type RelayEvent =
  | { type: 'delta'; text: string }
  | { type: 'done' }
  | { type: 'error'; message: string };

const encoder = new TextEncoder();

export function encodeEvent(event: RelayEvent): Uint8Array {
  return encoder.encode(`data: ${JSON.stringify(event)}\n\n`);
}

/** 把 SSE 文本切成 data 字段。跨块的半行留到下一次。 */
export function createSseDataParser(): (chunk: string) => string[] {
  let buffer = '';
  return (chunk) => {
    buffer += chunk;
    const lines = buffer.split(/\r?\n/);
    buffer = lines.pop() ?? '';
    return lines
      .filter((line) => line.startsWith('data:'))
      .map((line) => line.slice(5).trim());
  };
}

/** 从 DeepSeek 的 chat.completion.chunk 里取出正文增量。 */
export function deltaText(data: string): string {
  try {
    const parsed = JSON.parse(data) as {
      choices?: { delta?: { content?: unknown } }[];
    };
    const content = parsed.choices?.[0]?.delta?.content;
    return typeof content === 'string' ? content : '';
  } catch {
    return '';
  }
}

/** 一批 data 字段转成正文增量事件；遇到 [DONE] 时 done 为 true。 */
export function relayEvents(dataList: readonly string[]): {
  events: RelayEvent[];
  done: boolean;
} {
  const events: RelayEvent[] = [];
  for (const data of dataList) {
    if (data === '[DONE]') return { events, done: true };
    const text = deltaText(data);
    if (text) events.push({ type: 'delta', text });
  }
  return { events, done: false };
}

async function readWithin<T>(read: Promise<T>, ms: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error('idle timeout')), ms);
  });
  try {
    return await Promise.race([read, timeout]);
  } finally {
    clearTimeout(timer);
  }
}

/**
 * 把上游 SSE 转成本站的事件流。访客断开（流被取消）时中止上游请求；
 * 上游中途出错或长时间无数据时发一条 error 事件再结束。
 */
export function relayStream(
  upstream: ReadableStream<Uint8Array>,
  abort: AbortController,
  idleMs: number = IDLE_TIMEOUT_MS,
): ReadableStream<Uint8Array> {
  const reader = upstream.getReader();
  const decoder = new TextDecoder();
  const parse = createSseDataParser();

  const finish = (
    out: ReadableStreamDefaultController<Uint8Array>,
    event: RelayEvent,
  ) => {
    out.enqueue(encodeEvent(event));
    out.close();
    reader.cancel().catch(() => {});
  };

  const readStep = async () => {
    const { done, value } = await readWithin(reader.read(), idleMs);
    if (done) return { events: [], done: true };
    return relayEvents(parse(decoder.decode(value, { stream: true })));
  };

  // 一次 pull 至少交出一个事件，避免读到空块时消费方一直等。
  const pull = async (out: ReadableStreamDefaultController<Uint8Array>) => {
    let step = await readStep();
    while (step.events.length === 0 && !step.done) step = await readStep();
    for (const event of step.events) out.enqueue(encodeEvent(event));
    if (step.done) finish(out, { type: 'done' });
  };

  return new ReadableStream<Uint8Array>({
    async pull(out) {
      try {
        await pull(out);
      } catch {
        abort.abort();
        try {
          finish(out, { type: 'error', message: 'AI 的回答中断了，请重试' });
        } catch {
          // 流已被取消，没有人在读了。
        }
      }
    },
    cancel() {
      abort.abort();
      reader.cancel().catch(() => {});
    },
  });
}
