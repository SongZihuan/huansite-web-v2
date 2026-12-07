/**
 * 依赖输入：WebGL 上下文丢失回调 onLost。
 * 目标输出：监听 R3F Canvas 的 webglcontextlost 事件并在丢失时通知壳层降级为静态封面。
 * 任务边界：仅由懒加载的 3D Canvas 内部引用，不在 scene-host/index.ts 暴露。
 */
import { useThree } from '@react-three/fiber';
import { useEffect } from 'react';

export function ContextLossWatcher(props: { onLost: () => void }) {
  const canvas = useThree((state) => state.gl.domElement);
  const { onLost } = props;

  useEffect(() => {
    const handleLost = (event: Event) => {
      event.preventDefault();
      onLost();
    };
    canvas.addEventListener('webglcontextlost', handleLost);
    return () => canvas.removeEventListener('webglcontextlost', handleLost);
  }, [canvas, onLost]);

  return null;
}
