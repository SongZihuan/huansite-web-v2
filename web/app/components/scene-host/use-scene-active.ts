/**
 * 依赖输入：当前页面的 DOM 挂载状态、prefers-reduced-motion 媒体查询、WebGL 能力与 IntersectionObserver。
 * 目标输出：用于控制 3D 场景按需挂载、软件渲染探测和视口外暂停渲染的 hooks。
 * 任务边界：只负责客户端能力与可见性判断，不引用 Three.js 或业务数据。
 */
import { type RefObject, useEffect, useState } from 'react';
import {
  detectWebGLCapability,
  prefersReducedMotion,
} from '#/lib/scene-runtime.ts';

export type SceneCapability = {
  readonly checked: boolean;
  readonly canRender: boolean;
  readonly majorCaveat: boolean;
};

export function useSceneCapability(): SceneCapability {
  const [state, setState] = useState<SceneCapability>({
    checked: false,
    canRender: false,
    majorCaveat: false,
  });

  useEffect(() => {
    const query = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    const evaluate = () => {
      if (prefersReducedMotion()) {
        setState({ checked: true, canRender: false, majorCaveat: false });
        return;
      }
      const gl = detectWebGLCapability();
      setState({
        checked: true,
        canRender: gl.supported,
        majorCaveat: gl.majorCaveat,
      });
    };
    evaluate();
    query?.addEventListener?.('change', evaluate);
    return () => query?.removeEventListener?.('change', evaluate);
  }, []);

  return state;
}

export function useViewportActive(
  ref: RefObject<HTMLElement | null>,
  extraPaused = false,
): boolean {
  const [inView, setInView] = useState(true);
  const [visible, setVisible] = useState(true);

  useEffect(() => {
    const node = ref.current;
    if (!node || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (entry) setInView(entry.isIntersecting);
      },
      { threshold: 0.01 },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [ref]);

  useEffect(() => {
    const onVisibility = () => setVisible(!document.hidden);
    onVisibility();
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, []);

  return inView && visible && !extraPaused;
}
