/**
 * 3D 单页体验布局路由交给子路由的共享状态：跨面板保留的对话、关闭面板时的去向、
 * 是否为「用户主动打开面板」（避免直接打开页面时抢占焦点），以及构建期下发的文章摘要列表。
 */
import { useOutletContext } from 'react-router';
import type { StoryLayerPhase } from '#/components/story-scene/index.ts';
import type { PostSummary } from '#/lib/post-model.ts';
import type { ChatSession } from './chat-session.ts';

export type StoryOutletContext = {
  readonly chat: ChatSession;
  /** 切到 3D 体验内的另一个地址；与当前地址相同时什么都不做。 */
  readonly go: (path: string) => void;
  /** 仅在用户主动切换进入面板时为 true；直接访问页面加载时为 false。 */
  readonly panelAutoFocus: boolean;
  /** 由 story 布局 loader 在构建期下发的文章摘要，供对话面板推荐文章复用。 */
  readonly postSummaries: readonly PostSummary[];
  /** 当前三层渲染阶段：loading（加载中）、live（3D 就绪）、fallback（静态降级）。 */
  readonly layerPhase: StoryLayerPhase;
  /** 当前是否处于静态降级/预渲染态（未激活实时 3D 画布）。 */
  readonly isStatic: boolean;
  /** 3D 项目电脑屏幕投影是否已达到可见且可交互状态。 */
  readonly projectsMonitorInteractive: boolean;
  /** 镜头切换是否直达不做过渡动画（软件渲染或减少动态效果）。 */
  readonly instantCamera: boolean;
  /** 注册项目电脑屏幕内的 Finder 容器节点，供 3D 场景直接写入屏幕投影矩形。 */
  readonly registerProjectsScreen: (node: HTMLElement | null) => void;
  /** 注册项目面板的统一关闭回调（供窗口级 Escape 与关闭按钮共用同一淡出/直达路径）。 */
  readonly registerProjectsClose: (close: (() => void) | null) => void;
};

export function useStoryContext(): StoryOutletContext {
  return useOutletContext<StoryOutletContext>();
}
