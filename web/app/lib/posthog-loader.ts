/**
 * 依赖输入：PostHog 项目 token 和站点源（window.location.origin）。
 * 目标输出：初始化好的 posthog-js 精简版客户端，暴露 capture 与 registerForSession。
 * 任务边界：只由 site-analytics / story-analytics 通过动态 import 加载，不进入首包。
 *   用不从外部加载扩展的精简构建，SDK 脚本和请求都走本站同域；同页只初始化一次。
 */
import posthog from 'posthog-js/dist/module.slim.no-external.js';
import {
  buildPosthogConfig,
  type OfficeCaptureClient,
} from './office-analytics.ts';
import { readBootstrapDistinctId } from './posthog-fallback.ts';

let cachedClient: OfficeCaptureClient | null = null;

function browserBootstrapDistinctId(token: string): string | undefined {
  if (typeof window === 'undefined') return undefined;
  let localStorage: Storage | null = null;
  try {
    localStorage = window.localStorage;
  } catch {
    localStorage = null;
  }
  return (
    readBootstrapDistinctId(token, {
      localStorage,
      getCookie: () => (typeof document !== 'undefined' ? document.cookie : ''),
    }) ?? undefined
  );
}

export function loadPosthogClient(
  token: string,
  origin: string,
): OfficeCaptureClient {
  if (!cachedClient) {
    const bootstrapDistinctId = browserBootstrapDistinctId(token);
    posthog.init(token, buildPosthogConfig(origin, { bootstrapDistinctId }));
    cachedClient = {
      capture: (event, properties, timestamp) => {
        posthog.capture(event, properties, { timestamp });
      },
      registerForSession: (properties) => {
        posthog.register_for_session(properties);
      },
    };
  }
  return cachedClient;
}
