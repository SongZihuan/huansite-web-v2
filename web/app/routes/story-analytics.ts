/**
 * 3D 办公室的 PostHog 事件接线：单例上报器，以及 story 布局用的几个 hook
 * （阶段进出与停留、3D 就绪或降级、菜单链接点击、浮层时长）。
 * 只在浏览器的 effect 和事件回调里调用。预渲染不触发，非生产域名上什么都不发。
 * SDK 在 3D 首帧或降级之后、浏览器空闲时才动态加载，不进 /office 首包。
 */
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
} from '#/lib/office-analytics.ts';
import {
  detectWebGLCapability,
  prefersReducedMotion,
} from '#/lib/scene-runtime.ts';
import config from '#config';

/** 3D 层一直没就绪时，最迟这么久之后也开始加载 SDK。 */
const START_FALLBACK_MS = 8000;
const IDLE_TIMEOUT_MS = 3000;

const MENU_LINK_SELECTOR =
  'a.story-corner-menu-link, a.story-corner-social-link';

let instance: OfficeAnalytics | null = null;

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
      load: async () => {
        const { loadPosthogClient } = await import('#/lib/posthog-loader.ts');
        return loadPosthogClient(
          config.site.posthogKey,
          window.location.origin,
        );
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
): void {
  officeAnalytics().track(name, props);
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

  useEffect(() => {
    const analytics = officeAnalytics();
    analytics.setContext({
      input_type: window.matchMedia?.('(pointer: coarse)').matches
        ? 'touch'
        : 'pointer',
    });
    const id = window.setTimeout(analytics.start, START_FALLBACK_MS);
    return () => window.clearTimeout(id);
  }, []);

  useEffect(() => {
    const visible = document.visibilityState !== 'hidden';
    const left = dwell.current.enter(stageLabel, visible);
    if (left) trackOffice('office_stage_left', left);
    const from = previousStage.current;
    previousStage.current = stageLabel;
    officeAnalytics().setContext({ office_stage: stageLabel });
    trackOffice('office_stage_entered', {
      stage: stageLabel,
      from_stage: from,
      entry: from === null ? 'direct' : 'in_app',
    });
    if (from === 'desk' && stageLabel === 'office') {
      trackOffice('office_desk_portal', {});
    }
  }, [stageLabel]);

  useEffect(() => {
    const settle = () => {
      const segment = dwell.current.hide();
      if (segment) trackOffice('office_stage_left', segment);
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
    };
  }, []);

  useEffect(() => {
    officeAnalytics().setContext({ control_mode: controlMode });
  }, [controlMode]);

  useEffect(() => {
    const renderMode: OfficeRenderMode =
      layerPhase === 'fallback'
        ? 'static'
        : instantCamera
          ? '3d_lightweight'
          : '3d';
    officeAnalytics().setContext({ render_mode: renderMode });
  }, [layerPhase, instantCamera]);

  useEffect(() => {
    if (layerPhase === 'loading') return;
    if (layerPhase === 'live') {
      trackOffice('office_3d_ready', {
        load_ms: Math.round(performance.now()),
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
