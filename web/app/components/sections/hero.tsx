/**
 * 依赖输入：首页标题、标语、徽章文案、滚动折叠进度 progress 与跑道 ref。
 * 目标输出：全屏 3D 玩具桌面 Hero，随页面滚动连续收进全站共用 Header。
 * 任务边界：通过 React.lazy 在客户端按需加载 3D 场景，降级时展示静态图与文字。
 */
import { lazy, type RefObject, Suspense } from 'react';
import {
  SceneErrorBoundary,
  useSceneCapability,
  useViewportActive,
} from '#/components/scene-host/index.ts';
import { text } from './text.ts';

const LazyHeroCanvas = lazy(
  () => import('#/components/hero-scene/hero-canvas.tsx'),
);

function HeroFallbackImage(props: { src: string; alt: string }) {
  return (
    <img
      className="hero-fallback-img"
      src={props.src}
      alt={props.alt}
      width={1440}
      height={900}
      decoding="async"
    />
  );
}

export function Hero(props: {
  runwayRef: RefObject<HTMLElement | null>;
  badge: string;
  title: string;
  summary: string;
  progress: number;
  fallbackSrc?: string;
}) {
  const { canRender, majorCaveat } = useSceneCapability();
  const collapsed = props.progress >= 0.98;
  const active = useViewportActive(props.runwayRef, collapsed);
  const fallback = props.fallbackSrc ? (
    <HeroFallbackImage src={props.fallbackSrc} alt={text.heroSceneLabel} />
  ) : null;

  return (
    <section
      ref={props.runwayRef}
      className="hero-runway"
      aria-labelledby="hero-title"
    >
      <div
        className={
          collapsed ? 'hero-stage hero-stage--collapsed' : 'hero-stage'
        }
      >
        <div
          className="hero-canvas-layer"
          role="img"
          aria-label={text.heroSceneLabel}
        >
          {canRender ? (
            <SceneErrorBoundary fallback={fallback}>
              <Suspense fallback={fallback}>
                <LazyHeroCanvas active={active} majorCaveat={majorCaveat} />
              </Suspense>
            </SceneErrorBoundary>
          ) : (
            fallback
          )}
        </div>
        <div className="hero-overlay">
          <div className="hero-card">
            <span className="hero-badge">{props.badge}</span>
            <h1 id="hero-title">{props.title}</h1>
            <p>{props.summary}</p>
          </div>
          <a className="hero-scroll-cue" href="#home-sections">
            <span>{text.scrollHint}</span>
            <span className="hero-scroll-arrow" aria-hidden="true">
              ↓
            </span>
          </a>
        </div>
      </div>
    </section>
  );
}
