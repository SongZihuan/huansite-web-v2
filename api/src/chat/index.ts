/**
 * 依赖输入：Worker secret DEEPSEEK_API_KEY（本地放 .dev.vars）；可选的 Workers Rate
 * Limiting 绑定 RL_CHAT、D1 绑定 DB_CHAT（每日全站计数）；可选变量 CHAT_PROVIDER
 * （提供商 id，缺省 deepseek）、CHAT_DAILY_LIMIT（每个 UTC 日期的请求上限，缺省
 * 1500）；以及 @huansite/config 的 site.url 与仓库根级 content-generated 的
 * business.json、projects.json、posts.json、profile.json、codehuan.json 与
 * chat-context.json 与 chat-persona.json（只读数据，拼成 system prompt）。
 * 目标输出：POST /api/chat。请求体是 {"messages":[{"role","content"}]}，成功时返回
 * text/event-stream，每条是 `data: {"type":"delta"|"done"|"error",…}`；失败时返回
 * {"error","message"} JSON：没 key 或 D1 出错 503、每 IP 限流和每日上限 429（error
 * 分别是 rate_limited 和 daily_limit）、格式错 400、超长 413、非 JSON 415、非 POST
 * 405、上游失败 502、上游超时 504。
 * 任务边界：只做校验、限流、每日计数和流式转发提供商的回答。提供商只需实现
 * provider.ts 的 ChatProvider。不存对话，不记访客内容。错误响应和日志不带密钥或
 * 上游原文。访客断开时取消上游请求。
 */
export {
  type ChatBindings,
  type ChatEnv,
  type ChatOptions,
  registerChat,
} from './chat.ts';
export type { QuotaDatabase } from './daily-quota.ts';
export { DEEPSEEK_MODEL, DEEPSEEK_URL } from './deepseek.ts';
export { buildSystemPrompt } from './prompt.ts';
export type { ChatProvider, UpstreamFetch } from './provider.ts';
export type { RateLimiter } from './rate-limit.ts';
