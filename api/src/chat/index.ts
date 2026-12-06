/**
 * 依赖输入：Worker secret DEEPSEEK_API_KEY（本地放 .dev.vars）、可选的 Workers Rate
 * Limiting 绑定 RL_CHAT，以及 web/ 下的 config.json、businesses.json、
 * data/projects.json、data/posts.json（只读数据，拼成 system prompt）。
 * 目标输出：POST /api/chat。请求体是 {"messages":[{"role","content"}]}，成功时返回
 * text/event-stream，每条是 `data: {"type":"delta"|"done"|"error",…}`；失败时返回
 * {"error","message"} JSON：没 key 503、限流 429、格式错 400、超长 413、非 JSON 415、
 * 非 POST 405、上游失败 502、上游超时 504。
 * 任务边界：只做校验、限流和流式转发 DeepSeek 的回答。不存对话，不记访客内容，
 * 不做每日花费上限。错误响应和日志不带密钥或上游原文。访客断开时取消上游请求。
 */
export {
  type ChatBindings,
  type ChatEnv,
  type ChatOptions,
  registerChat,
} from './chat.ts';
export { buildSystemPrompt } from './prompt.ts';
export type { RateLimiter } from './rate-limit.ts';
export { DEEPSEEK_MODEL, DEEPSEEK_URL } from './upstream.ts';
