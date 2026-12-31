/**
 * 依赖输入：方向变化回调 onChange。
 * 目标输出：移动端与平板办公室自由走动用的单手虚拟摇杆（按实际底座尺寸动态计算活动半径，
 *   使用 Pointer Capture 独占当前触点并阻断冒泡，不影响摇杆外单指拖动转视角）。
 * 任务边界：纯 DOM 触控组件，不依赖 Three.js。
 */
import {
  type PointerEvent as ReactPointerEvent,
  useRef,
  useState,
} from 'react';
import type { Locale } from '#/lib/locale.ts';
import { storySceneCopy } from './copy.ts';

const RADIUS_RATIO = 0.34;
const MIN_RADIUS_PX = 32;

export function StoryJoystick(props: {
  locale?: Locale;
  onChange: (moveX: number, moveZ: number) => void;
}) {
  const text = storySceneCopy(props.locale ?? 'zh');
  const baseRef = useRef<HTMLDivElement>(null);
  const pointerIdRef = useRef<number | null>(null);
  const [knob, setKnob] = useState({ x: 0, y: 0, active: false });

  const updateFromClient = (clientX: number, clientY: number) => {
    const base = baseRef.current;
    if (!base) return;
    const rect = base.getBoundingClientRect();
    const maxRadius = Math.max(MIN_RADIUS_PX, rect.width * RADIUS_RATIO);
    let dx = clientX - (rect.left + rect.width * 0.5);
    let dy = clientY - (rect.top + rect.height * 0.5);
    const dist = Math.hypot(dx, dy);
    if (dist > maxRadius) {
      dx = (dx / dist) * maxRadius;
      dy = (dy / dist) * maxRadius;
    }
    setKnob({ x: dx, y: dy, active: true });
    props.onChange(dx / maxRadius, dy / maxRadius);
  };

  const reset = () => {
    pointerIdRef.current = null;
    setKnob({ x: 0, y: 0, active: false });
    props.onChange(0, 0);
  };

  const handleDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    event.stopPropagation();
    if (pointerIdRef.current !== null) return;
    pointerIdRef.current = event.pointerId;
    event.currentTarget.setPointerCapture(event.pointerId);
    updateFromClient(event.clientX, event.clientY);
  };

  const handleMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (pointerIdRef.current !== event.pointerId) return;
    event.stopPropagation();
    updateFromClient(event.clientX, event.clientY);
  };

  const handleUp = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (pointerIdRef.current !== event.pointerId) return;
    event.stopPropagation();
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
    reset();
  };

  return (
    <div
      ref={baseRef}
      className={
        knob.active ? 'story-joystick story-joystick--active' : 'story-joystick'
      }
      role="application"
      aria-label={text.joystickLabel}
      onPointerDown={handleDown}
      onPointerMove={handleMove}
      onPointerUp={handleUp}
      onPointerCancel={handleUp}
    >
      <div className="story-joystick-ring" aria-hidden="true" />
      <div
        className="story-joystick-knob"
        aria-hidden="true"
        style={{
          transform: `translate(${knob.x.toFixed(1)}px, ${knob.y.toFixed(1)}px)`,
        }}
      />
    </div>
  );
}
