/** 对话接口的上限。改动时同步前端 web/app/lib/chat.ts 的 HISTORY_MESSAGES 与 MAX_INPUT_CHARS。 */

/** 请求体上限（字节）。 */
export const MAX_BODY_BYTES = 64 * 1024;
/** 一次请求最多带多少条消息。超过视为格式错误。 */
export const MAX_INPUT_MESSAGES = 40;
/** 转给模型的最近消息条数（6 轮）。 */
export const HISTORY_MESSAGES = 12;
/** 访客单条消息的字数上限。 */
export const MAX_USER_CHARS = 1000;
/** 历史里 AI 单条回答的字数上限。 */
export const MAX_ASSISTANT_CHARS = 4000;
/** 模型单次回答的 token 上限。 */
export const MAX_TOKENS = 800;
/** 等上游返回响应头的时间。 */
export const CONNECT_TIMEOUT_MS = 20_000;
/** 流式回答两段之间的最长间隔。 */
export const IDLE_TIMEOUT_MS = 30_000;
