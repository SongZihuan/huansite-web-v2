/**
 * 依赖输入：POST /api/chat 返回的 text/event-stream 正文。
 * 目标输出：把字节流切成事件（delta、done、error），交给回调。
 * 任务边界：只解析本站的事件格式 `data: {"type":…}`，不发请求，不管界面状态。
 */

export type ChatEvent =
  | { readonly type: 'delta'; readonly text: string }
  | { readonly type: 'done' }
  | { readonly type: 'error'; readonly message: string };

function toEvent(data: string): ChatEvent | null {
  try {
    const value = JSON.parse(data) as Record<string, unknown>;
    if (value.type === 'delta' && typeof value.text === 'string') {
      return { type: 'delta', text: value.text };
    }
    if (value.type === 'done') return { type: 'done' };
    if (value.type === 'error') {
      const message = typeof value.message === 'string' ? value.message : '';
      return { type: 'error', message };
    }
  } catch {
    // 坏行跳过。
  }
  return null;
}

/** 返回一个解析函数。每次喂一段文本，交出这一段里完整的事件。 */
export function createChatEventParser(): (chunk: string) => ChatEvent[] {
  let buffer = '';
  return (chunk) => {
    buffer += chunk;
    const lines = buffer.split(/\r?\n/);
    buffer = lines.pop() ?? '';
    const events: ChatEvent[] = [];
    for (const line of lines) {
      if (!line.startsWith('data:')) continue;
      const event = toEvent(line.slice(5).trim());
      if (event) events.push(event);
    }
    return events;
  };
}

/** 读完整条流。读到 done 或 error 时停止，返回最后一个事件；流提前结束时返回 null。 */
export async function readChatEvents(
  body: ReadableStream<Uint8Array>,
  onDelta: (text: string) => void,
): Promise<ChatEvent | null> {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  const parse = createChatEventParser();
  for (;;) {
    const { done, value } = await reader.read();
    if (done) return null;
    for (const event of parse(decoder.decode(value, { stream: true }))) {
      if (event.type === 'delta') {
        onDelta(event.text);
        continue;
      }
      await reader.cancel().catch(() => {});
      return event;
    }
  }
}
