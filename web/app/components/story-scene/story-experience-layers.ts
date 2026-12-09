/**
 * 依赖输入：渲染阶段 phase（loading / live / fallback）、是否挂载 3D 舞台 mountStage、
 *   加载提示文案 loadingLabel、静态降级节点 fallback 与 3D 舞台节点 children。
 * 目标输出：固定尺寸容器内叠加 3D 舞台层、深色加载指示层与静态降级层；切换阶段时只改变各层
 *   opacity/visibility 与 inert/aria-hidden，不改变定位类型或容器尺寸，彻底避免布局跳动。
 * 任务边界：只负责三层阶段解析、可见性类名与无障碍属性切换，不持有能力检测或路由状态。
 *   仓库单测直接由 node --test 执行 .ts 文件，不引入 TSX 转译，因此此处用 createElement 编写以便直接单测。
 */
import { createElement, type ReactElement, type ReactNode } from 'react';

export type StoryLayerPhase = 'loading' | 'live' | 'fallback';

export type StoryLayerPhaseInput = {
  readonly checked: boolean;
  readonly canRender: boolean;
  readonly sceneFailed: boolean;
  readonly sceneReady: boolean;
};

export type StoryLayerVisibility = {
  readonly containerClass: string;
  readonly stageClass: string;
  readonly stageHidden: boolean;
  readonly loadingClass: string;
  readonly loadingHidden: boolean;
  readonly fallbackClass: string;
  readonly fallbackHidden: boolean;
};

/** 根据客户端能力检测、失败标记与首帧状态算出当前可见层阶段。 */
export function resolveStoryLayerPhase(
  input: StoryLayerPhaseInput,
): StoryLayerPhase {
  if (input.sceneFailed) return 'fallback';
  if (!input.checked) return 'loading';
  if (!input.canRender) return 'fallback';
  return input.sceneReady ? 'live' : 'loading';
}

/** 根据阶段算出三层各自的样式类名与隐藏状态，确保任意时刻仅有一层可交互。 */
export function resolveLayerVisibility(
  phase: StoryLayerPhase,
): StoryLayerVisibility {
  const isLive = phase === 'live';
  const isLoading = phase === 'loading';
  const isFallback = phase === 'fallback';
  return {
    containerClass: `story-experience story-experience--${phase}`,
    stageClass: isLive
      ? 'story-stage-layer story-stage-layer--ready'
      : 'story-stage-layer story-stage-layer--loading',
    stageHidden: !isLive,
    loadingClass: isLoading
      ? 'story-loading-layer story-loading-layer--visible'
      : 'story-loading-layer story-loading-layer--hidden',
    loadingHidden: !isLoading,
    fallbackClass: isFallback
      ? 'story-fallback-layer story-fallback-layer--visible'
      : 'story-fallback-layer story-fallback-layer--hidden',
    fallbackHidden: !isFallback,
  };
}

export type StoryExperienceLayersProps = {
  readonly phase: StoryLayerPhase;
  readonly mountStage: boolean;
  readonly loadingLabel: string;
  readonly fallback: ReactNode;
  readonly children?: ReactNode;
};

/** 同尺寸容器内叠加 3D 舞台、深色加载层与静态降级层，仅做 opacity 淡入淡出并阻断隐藏层焦点。 */
export function StoryExperienceLayers(
  props: StoryExperienceLayersProps,
): ReactElement {
  const vis = resolveLayerVisibility(props.phase);

  return createElement(
    'div',
    { className: vis.containerClass },
    props.mountStage
      ? createElement(
          'div',
          {
            className: vis.stageClass,
            inert: vis.stageHidden,
            'aria-hidden': vis.stageHidden ? true : undefined,
          },
          props.children,
        )
      : null,
    createElement(
      'div',
      {
        className: vis.loadingClass,
        inert: vis.loadingHidden,
        'aria-hidden': vis.loadingHidden ? true : undefined,
      },
      createElement(
        'div',
        {
          className: 'story-loading-indicator',
          role: 'status',
          'aria-live': 'polite',
        },
        createElement('span', {
          className: 'story-loading-ring',
          'aria-hidden': true,
        }),
        createElement(
          'p',
          { className: 'story-loading-label' },
          props.loadingLabel,
        ),
      ),
    ),
    createElement(
      'div',
      {
        className: vis.fallbackClass,
        inert: vis.fallbackHidden,
        'aria-hidden': vis.fallbackHidden ? true : undefined,
      },
      props.fallback,
    ),
  );
}
