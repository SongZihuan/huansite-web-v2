/**
 * 依赖输入：浏览器发往 /hz/* 的请求（posthog-js 的事件、配置和静态资源请求），
 *   可选的上游 fetch（测试注入）。
 * 目标输出：/hz/* 同域转发到 PostHog US Cloud。事件类请求转到 us.i.posthog.com，
 *   /static/* 与 /array/* 转到 us-assets.i.posthog.com。上游状态码和正文原样返回。
 * 任务边界：只做白名单路径转发。去掉访客 Cookie，用 CF-Connecting-IP 补
 *   X-Forwarded-For，不记录请求内容，不缓存，不读写密钥。不转发 session replay
 *   （/s/）等未使用的接口。只接受 GET、HEAD、POST、OPTIONS。
 */
export {
  MAX_PROXY_BODY_BYTES,
  POSTHOG_ASSET_HOST,
  POSTHOG_EVENT_HOST,
  POSTHOG_PROXY_PREFIX,
  type PosthogProxyOptions,
  registerPosthogProxy,
  resolvePosthogTarget,
} from './proxy.ts';
