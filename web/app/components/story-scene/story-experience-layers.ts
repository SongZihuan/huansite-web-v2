/**
 * 依赖输入：sceneOn（3D 场景是否处于活跃显示）、fallback（静态降级入口节点）与 children（3D 舞台节点）。
 * 目标输出：包裹静态降级层与 3D 舞台层的容器组件；3D 运行时对隐藏的降级层施加 inert 与 aria-hidden，
 *   防止键盘 Tab 落入不可见元素，3D 未运行或失败时恢复可见与可聚焦。
 * 任务边界：只负责两层的可见性与无障碍属性切换，不持有能力检测或路由状态。
 */
import { createElement, type ReactElement, type ReactNode } from 'react';

export type StoryExperienceLayersProps = {
  readonly sceneOn: boolean;
  readonly fallback: ReactNode;
  readonly children?: ReactNode;
};

/** 常驻静态入口层并在 sceneOn 时叠加 3D 舞台，隐藏静态层时用 inert 阻断不可见元素的焦点。 */
export function StoryExperienceLayers(
  props: StoryExperienceLayersProps,
): ReactElement {
  const { sceneOn, fallback, children } = props;
  return createElement(
    'div',
    {
      className: sceneOn
        ? 'story-experience story-experience--live'
        : 'story-experience',
    },
    createElement(
      'div',
      {
        className: sceneOn
          ? 'story-fallback-layer story-fallback-layer--sr'
          : 'story-fallback-layer',
        inert: sceneOn,
        'aria-hidden': sceneOn ? true : undefined,
      },
      fallback,
    ),
    sceneOn ? children : null,
  );
}
