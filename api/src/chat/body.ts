import { MAX_BODY_BYTES } from './limits.ts';

export type BodyText =
  | { readonly ok: true; readonly text: string }
  | { readonly ok: false };

/** 按字节读请求体，超过上限就停。Content-Length 已经超限时不读。 */
export async function readLimitedText(
  request: Request,
  maxBytes: number = MAX_BODY_BYTES,
): Promise<BodyText> {
  const declared = Number(request.headers.get('content-length'));
  if (Number.isFinite(declared) && declared > maxBytes) return { ok: false };
  if (!request.body) return { ok: true, text: '' };
  const reader = request.body.getReader();
  const decoder = new TextDecoder();
  let size = 0;
  let text = '';
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > maxBytes) {
      await reader.cancel().catch(() => {});
      return { ok: false };
    }
    text += decoder.decode(value, { stream: true });
  }
  return { ok: true, text: text + decoder.decode() };
}

export function isJsonContentType(value: string | undefined): boolean {
  const type = value?.split(';')[0]?.trim().toLowerCase();
  return type === 'application/json';
}
