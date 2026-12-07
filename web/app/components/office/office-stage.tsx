/**
 * 依赖输入：业务列表、当前选中索引、全景模式标志、选中与背景重置回调。
 * 目标输出：按需加载的深夜双工位 3D 工作室视口容器，支持视口外暂停、软件渲染低分单帧、上下文丢失降级与新风格静态交互封面。
 * 任务边界：不直接导入 Three.js，3D 代码全部通过 React.lazy 拆分到独立 chunk。
 */
import { lazy, Suspense, useCallback, useRef, useState } from 'react';
import {
  SceneErrorBoundary,
  useSceneCapability,
  useViewportActive,
} from '#/components/scene-host/index.ts';
import type { Business } from '#/lib/businesses.ts';
import { text } from './text.ts';

const LazyOfficeWorldCanvas = lazy(
  () => import('#/components/office-world/office-canvas.tsx'),
);

function OfficeStaticCover(props: {
  businesses: readonly Business[];
  selectedIndex: number;
  onSelect: (index: number) => void;
}) {
  return (
    <div className="office-static-cover">
      <div className="office-static-grid" aria-hidden="true" />
      <div className="office-static-inner">
        <p className="office-static-kicker">{text.coverKicker}</p>
        <div className="office-static-stations">
          {props.businesses.map((business, idx) => {
            const active = idx === props.selectedIndex;
            return (
              <button
                key={business.id}
                type="button"
                className={`office-static-card office-static-card--${business.accent}`}
                aria-pressed={active}
                onClick={() => props.onSelect(idx)}
              >
                <span className="office-static-card-top">
                  <span className="office-static-index">
                    {`${text.coverStationPrefix}${idx + 1}`}
                  </span>
                  <span className="office-static-role">
                    {active ? text.coverActiveBadge : business.role}
                  </span>
                </span>
                <strong className="office-static-name">{business.name}</strong>
                <span className="office-static-tagline">
                  {business.tagline}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

export function OfficeStage(props: {
  businesses: readonly Business[];
  selectedIndex: number;
  overview: boolean;
  onSelect: (index: number) => void;
  onResetOverview: () => void;
}) {
  const stageRef = useRef<HTMLDivElement>(null);
  const { canRender, majorCaveat } = useSceneCapability();
  const active = useViewportActive(stageRef);
  const [sceneFailed, setSceneFailed] = useState(false);
  const handleSceneFailure = useCallback(() => setSceneFailed(true), []);

  const fallback = (
    <OfficeStaticCover
      businesses={props.businesses}
      selectedIndex={props.selectedIndex}
      onSelect={props.onSelect}
    />
  );

  const sceneOn = canRender && !sceneFailed;

  return (
    <section
      ref={stageRef}
      className="office-stage-shell"
      aria-label={text.sceneLabel}
    >
      {sceneOn ? (
        <SceneErrorBoundary fallback={fallback} onError={handleSceneFailure}>
          <Suspense fallback={fallback}>
            <LazyOfficeWorldCanvas
              businesses={props.businesses}
              selectedIndex={props.selectedIndex}
              overview={props.overview}
              active={active}
              majorCaveat={majorCaveat}
              onSelect={props.onSelect}
              onResetOverview={props.onResetOverview}
              onContextLost={handleSceneFailure}
            />
          </Suspense>
          {!props.overview ? (
            <button
              type="button"
              className="office-stage-reset"
              onClick={props.onResetOverview}
            >
              {text.resetOverview}
            </button>
          ) : null}
        </SceneErrorBoundary>
      ) : (
        fallback
      )}
    </section>
  );
}
