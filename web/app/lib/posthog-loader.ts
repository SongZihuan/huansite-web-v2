/**
 * 依赖输入：PostHog 项目 token 和站点源（window.location.origin）。
 * 目标输出：初始化好的 posthog-js 精简版客户端，只暴露 capture。
 * 任务边界：只由 office-analytics 通过动态 import 加载，不进入官网和 /office 首包。
 *   用不从外部加载扩展的精简构建，SDK 脚本和请求都走本站同域。
 */
import posthog from 'posthog-js/dist/module.slim.no-external.js';
import {
  buildPosthogConfig,
  type OfficeCaptureClient,
} from './office-analytics.ts';

export function loadPosthogClient(
  token: string,
  origin: string,
): OfficeCaptureClient {
  posthog.init(token, buildPosthogConfig(origin));
  return {
    capture: (event, properties, timestamp) => {
      posthog.capture(event, properties, { timestamp });
    },
  };
}
