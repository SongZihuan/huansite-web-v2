/** 对话接口的上限。改动时同步前端 web/app/lib/chat-format.ts 的 HISTORY_MESSAGES 与 MAX_INPUT_CHARS。 */

/** 请求体上限（字节）。 */
export const MAX_BODY_BYTES = 16 * 1024;
/** 一次请求最多带多少条消息。超过视为格式错误。 */
export const MAX_INPUT_MESSAGES = 10;
/** 转给模型的历史轮数：当前问题之前最多带 2 轮「问—答」。 */
export const HISTORY_ROUNDS = 2;
/** 转给模型的最近消息条数：历史每轮 2 条，加上当前问题。 */
export const HISTORY_MESSAGES = HISTORY_ROUNDS * 2 + 1;
/** 访客单条消息的字数上限。超过返回 message_too_long。 */
export const MAX_USER_CHARS = 500;
/** 历史里 AI 单条回答的字数上限。历史由客户端提交，超过的部分直接截掉。 */
export const MAX_ASSISTANT_CHARS = 1500;
/** 模型单次回答的 token 上限。 */
export const MAX_TOKENS = 800;
/** 每个 UTC 日期全站最多放行的对话请求数，CHAT_DAILY_LIMIT 缺失或不合法时的默认值。 */
export const DEFAULT_DAILY_LIMIT = 1500;
/** 等上游返回响应头的时间。 */
export const CONNECT_TIMEOUT_MS = 20_000;
/** 流式回答两段之间的最长间隔。 */
export const IDLE_TIMEOUT_MS = 30_000;
