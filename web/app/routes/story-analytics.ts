/**
 * 3D 办公室的 PostHog 事件接线：单例上报器，以及 story 布局用的几个 hook
 * （阶段进出与停留、3D 就绪或降级、菜单链接点击、浮层时长）。
 * 只在浏览器的 effect 和事件回调里调用。预渲染不触发，非生产域名上什么都不发。
 * SDK 在 3D 首帧或降级之后、浏览器空闲时才动态加载，不进 /office 首包。
 */

import config from '@huansite/config' with { type: 'json' };
import { useEffect, useRef } from 'react';
import {
  createDwellTracker,
  createOfficeAnalytics,
  menuLinkId,
  type OfficeAnalytics,
  type OfficeControlMode,
  type OfficeEventMap,
  type OfficeEventName,
  type OfficeRenderMode,
  type OfficeStageLabel,
  officeLoadMs,
} from '#/lib/office-analytics.ts';
import {
  detectWebGLCapability,
  prefersReducedMotion,
} from '#/lib/scene-runtime.ts';
import { loadSharedPosthogClient } from './site-analytics.ts';

/** 3D 层一直没就绪时，最迟这么久之后也开始加载 SDK。 */
const START_FALLBACK_MS = 8000;
const IDLE_TIMEOUT_MS = 3000;

/** 这个文档里 story 布局挂载过几次。只有直接从 /office 打开的第一次，才从导航开始算 3D 耗时。 */
let layoutMounts = 0;

type StageEventName =
  | 'office_stage_entered'
  | 'office_stage_left'
  | 'office_desk_portal';

type PendingStageEvent = {
  [K in StageEventName]: {
    name: K;
    props: OfficeEventMap[K];
    /** 事件发生时所在阶段，写进公共属性 office_stage。 */
    stage: OfficeStageLabel;
    at: Date;
  };
}[StageEventName];

const MENU_LINK_SELECTOR =
  'a.story-corner-menu-link, a.story-corner-social-link';

let instance: OfficeAnalytics | null = null;

/** 这个文档里 story 布局挂载过几次。只有文档本身从 /office 打开的第一次，才从导航开始算 3D 耗时。 */
/** 当前文档是不是直接从 /office 打开的。用导航记录判断，站内跳转不改变它。 */
function documentLoadedFromOffice(): boolean {
  if (typeof window === 'undefined') return false;
  const entry = performance.getEntriesByType('navigation')[0];
  if (!entry) return false;
  try {
    const path = new URL(entry.name).pathname;
    return path.startsWith('/office') || path.startsWith('/en/office');
  } catch {
    return false;
  }
}

function scheduleIdle(run: () => void): void {
  if (typeof window.requestIdleCallback === 'function') {
    window.requestIdleCallback(run, { timeout: IDLE_TIMEOUT_MS });
  } else {
    window.setTimeout(run, 0);
  }
}

function officeAnalytics(): OfficeAnalytics {
  if (!instance) {
    const browser = typeof window !== 'undefined';
    instance = createOfficeAnalytics({
      token: config.site.posthogKey,
      hostname: browser ? window.location.hostname : '',
      port: browser ? window.location.port : '',
      load: async () => {
        const client = await loadSharedPosthogClient();
        return {
          capture: (event, properties, timestamp) => {
            client.capture(
              event,
              { locale: 'zh', page_group: 'office', ...properties },
              timestamp,
            );
          },
        };
      },
      schedule: scheduleIdle,
    });
  }
  return instance;
}

/** 上报一个办公室事件。预览域名和本地开发环境不会发出。 */
export function trackOffice<K extends OfficeEventName>(
  name: K,
  props: OfficeEventMap[K],
  occurredAt?: Date,
): void {
  officeAnalytics().track(name, props, occurredAt);
}

function fallbackReason(): OfficeEventMap['office_3d_fallback']['reason'] {
  if (prefersReducedMotion()) return 'reduced_motion';
  return detectWebGLCapability().supported ? 'error' : 'no_webgl';
}

export type StoryAnalyticsInput = {
  readonly stageLabel: OfficeStageLabel;
  readonly layerPhase: 'loading' | 'live' | 'fallback';
  readonly controlMode: OfficeControlMode;
  /** 软件渲染或减少动态效果时为 true。 */
  readonly instantCamera: boolean;
};

/** story 布局调用一次：公共属性、阶段进出与停留、3D 就绪与降级、菜单链接点击。 */
export function useStoryAnalytics(input: StoryAnalyticsInput): void {
  const { stageLabel, layerPhase, controlMode, instantCamera } = input;
  const dwell = useRef(createDwellTracker(() => performance.now()));
  const previousStage = useRef<OfficeStageLabel | null>(null);
  const mountedAt = useRef(0);
  const directLoad = useRef(false);

  useEffect(() => {
    layoutMounts += 1;
    mountedAt.current = performance.now();
    directLoad.current = layoutMounts === 1 && documentLoadedFromOffice();
    const analytics = officeAnalytics();
    // 公共属性存在模块单例里。再次进入 /office 时先清掉上一次的模式，等这次的 3D 状态确定后再写入。
    analytics.setContext({
      control_mode: undefined,
      render_mode: undefined,
      input_type: window.matchMedia?.('(pointer: coarse)').matches
        ? 'touch'
        : 'pointer',
    });
    contextReady.current = false;
    const id = window.setTimeout(analytics.start, START_FALLBACK_MS);
    return () => window.clearTimeout(id);
  }, []);

  // 首次进入时 3D 状态还没确定，公共属性 control_mode、render_mode 还不可靠。
  // 这时发生的阶段进出先存起来，等状态确定后按发生顺序、带发生时刻补发。
  const contextReady = useRef(false);
  const currentStageRef = useRef(stageLabel);
  currentStageRef.current = stageLabel;
  const pendingStageEvents = useRef<PendingStageEvent[]>([]);

  const emitStageEvent = (item: PendingStageEvent) => {
    if (!contextReady.current) {
      pendingStageEvents.current.push(item);
      return;
    }
    const analytics = officeAnalytics();
    const current = currentStageRef.current;
    analytics.setContext({ office_stage: item.stage });
    if (item.name === 'office_stage_entered') {
      trackOffice(item.name, item.props, item.at);
    } else if (item.name === 'office_stage_left') {
      trackOffice(item.name, item.props, item.at);
    } else {
      trackOffice(item.name, item.props, item.at);
    }
    analytics.setContext({ office_stage: current });
  };
  const emitRef = useRef(emitStageEvent);
  emitRef.current = emitStageEvent;

  const flushPendingStageEvents = () => {
    const pending = pendingStageEvents.current;
    pendingStageEvents.current = [];
    for (const item of pending) emitRef.current(item);
  };
  const flushRef = useRef(flushPendingStageEvents);
  flushRef.current = flushPendingStageEvents;

  useEffect(() => {
    const visible = document.visibilityState !== 'hidden';
    const left = dwell.current.enter(stageLabel, visible);
    if (left) {
      emitRef.current({
        name: 'office_stage_left',
        props: left,
        stage: left.stage,
        at: new Date(),
      });
    }
    const from = previousStage.current;
    previousStage.current = stageLabel;
    officeAnalytics().setContext({ office_stage: stageLabel });
    emitRef.current({
      name: 'office_stage_entered',
      props: {
        stage: stageLabel,
        from_stage: from,
        entry: from === null ? 'direct' : 'in_app',
      },
      stage: stageLabel,
      at: new Date(),
    });
    if (from === 'desk' && stageLabel === 'office') {
      emitRef.current({
        name: 'office_desk_portal',
        props: {},
        stage: stageLabel,
        at: new Date(),
      });
    }
  }, [stageLabel]);

  useEffect(() => {
    const settle = () => {
      const segment = dwell.current.hide();
      if (segment) {
        emitRef.current({
          name: 'office_stage_left',
          props: segment,
          stage: segment.stage,
          at: new Date(),
        });
      }
    };
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') settle();
      else dwell.current.show();
    };
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('pagehide', settle);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('pagehide', settle);
      // 站内离开（如浏览器后退到官网页面）不会触发 pagehide，卸载时结算当前阶段。
      settle();
      // 3D 状态始终没确定就离开时，把暂存的阶段事件也发出去，不丢。
      contextReady.current = true;
      flushRef.current();
    };
  }, []);

  // 3D 状态确定之前这两个值还不可靠，此时的事件（如首次进入）不带它们。
  useEffect(() => {
    if (layerPhase === 'loading') return;
    const renderMode: OfficeRenderMode =
      layerPhase === 'fallback'
        ? 'static'
        : instantCamera
          ? '3d_lightweight'
          : '3d';
    officeAnalytics().setContext({
      control_mode: controlMode,
      render_mode: renderMode,
    });
    if (!contextReady.current) {
      contextReady.current = true;
      flushRef.current();
    }
  }, [layerPhase, instantCamera, controlMode]);

  useEffect(() => {
    if (layerPhase === 'loading') return;
    if (layerPhase === 'live') {
      trackOffice('office_3d_ready', {
        load_ms: officeLoadMs({
          now: performance.now(),
          mountedAt: mountedAt.current,
          directLoad: directLoad.current,
        }),
      });
    } else {
      trackOffice('office_3d_fallback', { reason: fallbackReason() });
    }
    officeAnalytics().start();
  }, [layerPhase]);

  useEffect(() => {
    const onClick = (event: MouseEvent) => {
      const anchor = (event.target as Element | null)?.closest?.(
        MENU_LINK_SELECTOR,
      );
      const href = anchor?.getAttribute('href');
      if (!href) return;
      trackOffice('office_menu_link_clicked', {
        link_id: menuLinkId(href, window.location.origin),
      });
    };
    document.addEventListener('click', onClick);
    return () => document.removeEventListener('click', onClick);
  }, []);
}

/** 浮层（委托信、咖啡机、业务简介卡）关闭时上报打开了多久。 */
export function useDialogAnalytics(target: string | null): void {
  useEffect(() => {
    if (!target) return;
    const openedAt = performance.now();
    return () => {
      trackOffice('office_dialog_closed', {
        target,
        open_ms: Math.round(performance.now() - openedAt),
      });
    };
  }, [target]);
}
