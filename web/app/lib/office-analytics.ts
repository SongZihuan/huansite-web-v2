/**
 * 依赖输入：站点 PostHog 项目 token、当前主机名，以及由调用方注入的「加载客户端」和
 *   「空闲调度」函数。
 * 目标输出：3D 办公室（/office 前缀）的自定义事件上报器：事件名与属性类型、公共属性合并、
 *   加载前的内存队列、posthog-js 的初始化配置、可见时长累计和菜单链接标识。
 * 任务边界：只在生产域名上报，其他域名和预渲染环境 track 什么都不做。不自动记页面浏览、
 *   不开 autocapture 和 session replay，不上报 AI 问答原文或任何输入内容，不直接
 *   import posthog-js 的运行时代码（由 posthog-loader.ts 懒加载）。
 */
import type { PostHogConfig } from 'posthog-js/dist/module.slim.no-external.js';
import { isProductionAnalyticsHost } from './analytics.ts';

/** 前端 api_host 是「站点源 + 这个前缀」，由 Worker 的 /hz/* 同域转发到 PostHog US Cloud。 */
export const POSTHOG_PROXY_PATH = '/hz';

/** PostHog 应用地址，用于 SDK 生成指回控制台的链接；采集请求不发往这里。 */
export const POSTHOG_UI_HOST = 'https://us.posthog.com';

/** SDK 就绪前最多暂存的事件数。超出时丢最早的。 */
export const OFFICE_QUEUE_LIMIT = 50;

export type OfficeStageLabel =
  | 'desk'
  | 'office'
  | 'chat'
  | 'projects'
  | 'writing';
export type OfficeControlMode = 'free' | 'fixed';
export type OfficeRenderMode = '3d' | '3d_lightweight' | 'static';
export type OfficeInputType = 'touch' | 'pointer';

/** 附在每个事件上的公共属性。 */
export type OfficeContext = {
  office_stage?: OfficeStageLabel;
  control_mode?: OfficeControlMode;
  render_mode?: OfficeRenderMode;
  input_type?: OfficeInputType;
};

/** 事件名到事件属性的映射。属性不含任何输入内容。 */
export type OfficeEventMap = {
  office_stage_entered: {
    stage: OfficeStageLabel;
    from_stage: OfficeStageLabel | null;
    entry: 'direct' | 'in_app';
  };
  office_stage_left: { stage: OfficeStageLabel; dwell_ms: number };
  office_desk_portal: Record<string, never>;
  office_camera_preset_changed: { preset: string; from_preset: string };
  office_control_mode_changed: { to_mode: OfficeControlMode };
  office_object_interacted: { target: string };
  office_dialog_closed: { target: string; open_ms: number };
  office_coffee_poured: { cups: number };
  office_finder_project_selected: {
    project_id: string;
    view: string;
    filter: string;
  };
  office_finder_project_opened: { project_id: string };
  office_finder_filter_changed: { filter: string };
  office_finder_info_toggled: { expanded: boolean };
  office_chat_message_sent: {
    source: 'composer' | 'suggestion';
    suggestion_index: number | null;
    turn_index: number;
    input_chars: number;
  };
  office_chat_reply_finished: { outcome: string; latency_ms: number };
  office_3d_ready: { load_ms: number };
  office_3d_fallback: {
    reason: 'no_webgl' | 'reduced_motion' | 'error';
  };
  office_menu_link_clicked: { link_id: string };
};

export type OfficeEventName = keyof OfficeEventMap;

/** 加载完成的 PostHog 客户端里，本站用到的两个方法。 */
export type OfficeCaptureClient = {
  capture: (
    event: string,
    properties: Record<string, unknown>,
    timestamp: Date,
  ) => void;
  registerForSession?: (properties: Record<string, unknown>) => void;
};

export type OfficeAnalyticsDeps = {
  readonly token: string;
  readonly hostname: string;
  readonly port?: string;
  /** 懒加载并初始化 SDK，返回可上报的客户端。失败时 reject。 */
  readonly load: () => Promise<OfficeCaptureClient>;
  /** 在浏览器空闲时执行回调。 */
  readonly schedule: (run: () => void) => void;
  /** 当前时间，默认 new Date()。事件按发生时刻记，不按 SDK 就绪时刻。 */
  readonly now?: () => Date;
};

export type OfficeAnalytics = {
  readonly enabled: boolean;
  track: <K extends OfficeEventName>(
    name: K,
    props: OfficeEventMap[K],
    /** 事件发生的时刻。延迟上报（如等 3D 状态确定）时传入，默认是调用时刻。 */
    occurredAt?: Date,
  ) => void;
  /** 值为 undefined 的键会从公共属性里删掉，不会作为 undefined 上报。 */
  setContext: (
    patch: { [K in keyof OfficeContext]?: OfficeContext[K] | undefined },
  ) => void;
  /** 开始加载 SDK（幂等）。加载完成后补发暂存的事件。 */
  start: () => void;
};

type Pending = {
  name: string;
  properties: Record<string, unknown>;
  at: Date;
};

/** 只在生产域名、且有 token 时启用。 */
export function isOfficeAnalyticsEnabled(
  hostname: string,
  token: string,
  port = '',
): boolean {
  return token.length > 0 && isProductionAnalyticsHost(hostname, port);
}

/**
 * posthog-js 初始化配置：开启页面离开自动采集，$pageview 由路由钩子手动上报。
 * 关闭 autocapture、session replay、热图、死点击、异常采集、问卷、对话、产品导览和
 * web 实验，不请求 feature flag，不从外部加载扩展脚本。
 * 存储用 Cookie 加 localStorage。匿名访客不建人员档案。
 */
export function buildPosthogConfig(
  origin: string,
  options: { readonly bootstrapDistinctId?: string } = {},
): Partial<PostHogConfig> {
  const base: Partial<PostHogConfig> = {
    api_host: `${origin}${POSTHOG_PROXY_PATH}`,
    ui_host: POSTHOG_UI_HOST,
    autocapture: false,
    capture_pageview: false,
    capture_pageleave: true,
    capture_dead_clicks: false,
    capture_heatmaps: false,
    capture_exceptions: false,
    disable_session_recording: true,
    disable_surveys: true,
    disable_conversations: true,
    disable_product_tours: true,
    disable_web_experiments: true,
    disable_external_dependency_loading: true,
    advanced_disable_flags: true,
    persistence: 'localStorage+cookie',
    person_profiles: 'identified_only',
  };
  if (options.bootstrapDistinctId) {
    base.bootstrap = {
      distinctID: options.bootstrapDistinctId,
      isIdentifiedID: false,
    };
  }
  return base;
}

export function createOfficeAnalytics(
  deps: OfficeAnalyticsDeps,
): OfficeAnalytics {
  const enabled = isOfficeAnalyticsEnabled(
    deps.hostname,
    deps.token,
    deps.port,
  );
  let context: OfficeContext = {};
  let client: OfficeCaptureClient | null = null;
  let started = false;
  let queue: Pending[] = [];

  const send = (event: Pending) => {
    try {
      client?.capture(event.name, event.properties, event.at);
    } catch {
      // 统计出错不能影响页面。
    }
  };

  return {
    enabled,
    setContext(patch) {
      if (!enabled) return;
      const next: OfficeContext = { ...context, ...patch };
      for (const key of Object.keys(patch) as (keyof OfficeContext)[]) {
        if (patch[key] === undefined) delete next[key];
      }
      context = next;
    },
    track(name, props, occurredAt) {
      if (!enabled) return;
      const event: Pending = {
        name,
        properties: { ...context, ...props },
        at: occurredAt ?? (deps.now ?? (() => new Date()))(),
      };
      if (client) {
        send(event);
        return;
      }
      queue.push(event);
      if (queue.length > OFFICE_QUEUE_LIMIT) queue.shift();
    },
    start() {
      if (!enabled || started) return;
      started = true;
      deps.schedule(() => {
        deps
          .load()
          .then((loaded) => {
            client = loaded;
            const pending = queue;
            queue = [];
            for (const event of pending) send(event);
          })
          .catch(() => {
            started = false;
            queue = [];
          });
      });
    },
  };
}

export type DwellSegment = { stage: OfficeStageLabel; dwell_ms: number };

/**
 * 阶段停留时长，只累计页面可见的时间。切走阶段、页面隐藏时各结算一段，
 * 同一阶段的多段相加就是总停留。
 */
export function createDwellTracker(now: () => number) {
  let stage: OfficeStageLabel | null = null;
  let since: number | null = null;

  const settle = (): DwellSegment | null => {
    if (stage === null || since === null) return null;
    const dwell = Math.max(0, Math.round(now() - since));
    since = null;
    return { stage, dwell_ms: dwell };
  };

  return {
    /** 进入新阶段。返回上一阶段的未结算时长。 */
    enter(next: OfficeStageLabel, visible: boolean): DwellSegment | null {
      const previous = settle();
      stage = next;
      since = visible ? now() : null;
      return previous;
    },
    /** 页面隐藏：结算当前这一段。 */
    hide(): DwellSegment | null {
      return settle();
    },
    /** 页面重新可见：开始新的一段。 */
    show(): void {
      if (stage !== null && since === null) since = now();
    },
  };
}

/**
 * 3D 就绪耗时。整个文档从 /office 打开的第一次进入，从导航开始算；
 * 从官网站内跳转进来、或离开后又回来，从布局挂载时算，不把之前停留的时间算进去。
 */
export function officeLoadMs(input: {
  now: number;
  mountedAt: number;
  directLoad: boolean;
}): number {
  const start = input.directLoad ? 0 : input.mountedAt;
  return Math.max(0, Math.round(input.now - start));
}

/** 3D 体验右上角菜单里的链接标识：站内给路径，外链给 github、x、email。 */
export function menuLinkId(href: string, origin: string): string {
  if (href.startsWith('mailto:')) return 'email';
  let url: URL;
  try {
    url = new URL(href, origin);
  } catch {
    return 'unknown';
  }
  if (url.origin === origin) return url.pathname;
  if (url.hostname === 'github.com') return 'github';
  if (url.hostname === 'x.com' || url.hostname === 'twitter.com') return 'x';
  return 'external';
}
