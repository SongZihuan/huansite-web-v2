import type { Context } from 'hono';

/** 错误码到状态码和中文提示。响应里只有这两个字段，不带密钥或上游原文。 */
const failures = {
  unavailable: [503, 'AI 暂时不可用'],
  rate_limited: [429, '问得太快了，请稍后再试'],
  daily_limit: [
    429,
    '今天的 AI 问答次数用完了，请明天再来（每天北京时间 8 点重置）',
  ],
  method_not_allowed: [405, '只接受 POST'],
  unsupported_media_type: [415, '请求体必须是 JSON'],
  payload_too_large: [413, '请求太大了'],
  message_too_long: [413, '消息太长了，请缩短一些'],
  invalid_json: [400, '请求体不是合法的 JSON'],
  invalid_messages: [400, '消息格式不对'],
  upstream_error: [502, 'AI 暂时没有回应，请稍后再试'],
  upstream_timeout: [504, 'AI 回应超时，请稍后再试'],
} as const;

export type ChatFailure = keyof typeof failures;

export function failureBody(error: ChatFailure): {
  error: ChatFailure;
  message: string;
} {
  return { error, message: failures[error][1] };
}

export function fail(c: Context, error: ChatFailure): Response {
  const [status] = failures[error];
  const headers: Record<string, string> = { 'cache-control': 'no-store' };
  if (error === 'method_not_allowed') headers.allow = 'POST';
  return c.json(failureBody(error), status, headers);
}
