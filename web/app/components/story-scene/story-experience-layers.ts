/**
 * 依赖输入：sceneOn（是否挂载 3D 舞台）、sceneReady（3D 首帧是否已渲染完成）、
 *   fallbackSettled（静态层淡出过渡是否结束）、fallback（静态降级入口节点）与 children（3D 舞台节点）。
 * 目标输出：包裹静态降级层与 3D 舞台层的容器组件；3D 首帧就绪前保持静态层可见可聚焦而隐藏 3D 层，
 *   就绪后淡入 3D 层并淡出静态层，同时对不可见层施加 inert 与 aria-hidden 防止键盘落入隐藏元素。
 * 任务边界：只负责两层的可见性、过渡类名与无障碍属性切换，不持有能力检测或路由状态。
 *   仓库单测直接由 node --test 执行 .ts 文件，不引入 TSX 转译，因此此处用 createElement 编写以便直接单测。
 */
import { createElement, type ReactElement, type ReactNode } from 'react';

export type StoryExperienceLayersProps = {
  readonly sceneOn: boolean;
  readonly sceneReady?: boolean;
  readonly fallbackSettled?: boolean;
  readonly fallback: ReactNode;
  readonly children?: ReactNode;
};

function fallbackLayerClass(live: boolean, settled: boolean): string {
  if (!live) return 'story-fallback-layer';
  if (settled) return 'story-fallback-layer story-fallback-layer--sr';
  return 'story-fallback-layer story-fallback-layer--fading';
}

/** 常驻静态入口层并在 3D 首帧就绪后平滑切换至 3D 舞台，隐藏层用 inert 阻断焦点。 */
export function StoryExperienceLayers(
  props: StoryExperienceLayersProps,
): ReactElement {
  const { sceneOn, fallback, children } = props;
  const live = sceneOn && (props.sceneReady ?? sceneOn);
  const settled = props.fallbackSettled ?? live;

  return createElement(
    'div',
    {
      className: live
        ? 'story-experience story-experience--live'
        : 'story-experience',
    },
    createElement(
      'div',
      {
        className: fallbackLayerClass(live, settled),
        inert: live,
        'aria-hidden': live ? true : undefined,
      },
      fallback,
    ),
    sceneOn
      ? createElement(
          'div',
          {
            className: live
              ? 'story-stage-layer story-stage-layer--ready'
              : 'story-stage-layer story-stage-layer--loading',
            inert: !live,
            'aria-hidden': !live ? true : undefined,
          },
          children,
        )
      : null,
  );
}
