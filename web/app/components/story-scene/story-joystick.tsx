/**
 * 依赖输入：方向变化回调 onChange。
 * 目标输出：移动端办公室自由走动用的单手虚拟摇杆（Pointer Capture 拖拽，不滚动页面）。
 * 任务边界：纯 DOM 触控组件，不依赖 world-scene 或 Three.js。
 */
import {
  type PointerEvent as ReactPointerEvent,
  useRef,
  useState,
} from 'react';
import { text } from './text.ts';

const MAX_RADIUS = 38;

export function StoryJoystick(props: {
  onChange: (moveX: number, moveZ: number) => void;
}) {
  const baseRef = useRef<HTMLDivElement>(null);
  const pointerIdRef = useRef<number | null>(null);
  const [knob, setKnob] = useState({ x: 0, y: 0, active: false });

  const updateFromClient = (clientX: number, clientY: number) => {
    const base = baseRef.current;
    if (!base) return;
    const rect = base.getBoundingClientRect();
    let dx = clientX - (rect.left + rect.width * 0.5);
    let dy = clientY - (rect.top + rect.height * 0.5);
    const dist = Math.hypot(dx, dy);
    if (dist > MAX_RADIUS) {
      dx = (dx / dist) * MAX_RADIUS;
      dy = (dy / dist) * MAX_RADIUS;
    }
    setKnob({ x: dx, y: dy, active: true });
    props.onChange(dx / MAX_RADIUS, dy / MAX_RADIUS);
  };

  const reset = () => {
    pointerIdRef.current = null;
    setKnob({ x: 0, y: 0, active: false });
    props.onChange(0, 0);
  };

  const handleDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (pointerIdRef.current !== null) return;
    pointerIdRef.current = event.pointerId;
    event.currentTarget.setPointerCapture(event.pointerId);
    updateFromClient(event.clientX, event.clientY);
  };

  const handleMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (pointerIdRef.current !== event.pointerId) return;
    updateFromClient(event.clientX, event.clientY);
  };

  const handleUp = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (pointerIdRef.current !== event.pointerId) return;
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
      <span className="story-joystick-tag" aria-hidden="true">
        {text.joystickTag}
      </span>
    </div>
  );
}
