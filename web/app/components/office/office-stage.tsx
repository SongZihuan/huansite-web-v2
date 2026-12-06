/**
 * 依赖输入：业务列表、当前选中索引、全景模式标志、选中与背景重置回调。
 * 目标输出：按需加载的 3D 办公室视口容器，支持视口外暂停、软件渲染降级与无 WebGL 静态图。
 * 任务边界：不直接导入 Three.js，3D 代码全部通过 React.lazy 拆分到独立 chunk。
 */
import { lazy, Suspense, useRef } from 'react';
import {
  SceneErrorBoundary,
  useSceneCapability,
  useViewportActive,
} from '#/components/scene-host/index.ts';
import type { Business } from '#/lib/businesses.ts';
import { text } from './text.ts';

const LazyOfficeCanvas = lazy(
  () => import('#/components/office-scene/office-canvas.tsx'),
);

function OfficeFallback(props: { src: string }) {
  return (
    <img
      className="office-fallback-img"
      src={props.src}
      alt={text.sceneLabel}
      width={1440}
      height={810}
      decoding="async"
    />
  );
}

export function OfficeStage(props: {
  businesses: readonly Business[];
  selectedIndex: number;
  overview: boolean;
  onSelect: (index: number) => void;
  onResetOverview: () => void;
  fallbackSrc: string;
}) {
  const stageRef = useRef<HTMLDivElement>(null);
  const { canRender, majorCaveat } = useSceneCapability();
  const active = useViewportActive(stageRef);
  const fallback = <OfficeFallback src={props.fallbackSrc} />;

  return (
    <section
      ref={stageRef}
      className="office-stage-shell"
      aria-label={text.sceneLabel}
    >
      {canRender ? (
        <SceneErrorBoundary fallback={fallback}>
          <Suspense fallback={fallback}>
            <LazyOfficeCanvas
              businesses={props.businesses}
              selectedIndex={props.selectedIndex}
              overview={props.overview}
              active={active}
              majorCaveat={majorCaveat}
              onSelect={props.onSelect}
              onResetOverview={props.onResetOverview}
            />
          </Suspense>
        </SceneErrorBoundary>
      ) : (
        fallback
      )}
    </section>
  );
}
