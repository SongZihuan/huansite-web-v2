/**
 * 依赖输入：方向变化回调 onChange、禁用状态与可访问名称。
 * 目标输出：移动端与触屏单手操控虚拟摇杆（Pointer Capture 拖拽，外圈推满自动加速）。
 * 任务边界：纯 DOM 触控交互组件，不直接持有物理引擎或 Three.js 实例。
 */
import {
  type PointerEvent as ReactPointerEvent,
  useRef,
  useState,
} from 'react';
import { text } from './text.ts';

const MAX_RADIUS = 40;
const BOOST_THRESHOLD = 0.86;

export function VirtualJoystick(props: {
  onChange: (moveX: number, moveZ: number, boost: boolean) => void;
}) {
  const baseRef = useRef<HTMLDivElement>(null);
  const pointerIdRef = useRef<number | null>(null);
  const [knob, setKnob] = useState({ x: 0, y: 0, active: false, boost: false });

  const updateFromClient = (clientX: number, clientY: number) => {
    const base = baseRef.current;
    if (!base) return;
    const rect = base.getBoundingClientRect();
    const cx = rect.left + rect.width * 0.5;
    const cy = rect.top + rect.height * 0.5;
    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > MAX_RADIUS) {
      dx = (dx / dist) * MAX_RADIUS;
      dy = (dy / dist) * MAX_RADIUS;
    }
    const nx = dx / MAX_RADIUS;
    const ny = dy / MAX_RADIUS;
    const mag = Math.hypot(nx, ny);
    const boost = mag >= BOOST_THRESHOLD;
    setKnob({ x: dx, y: dy, active: true, boost });
    props.onChange(nx, ny, boost);
  };

  const reset = () => {
    pointerIdRef.current = null;
    setKnob({ x: 0, y: 0, active: false, boost: false });
    props.onChange(0, 0, false);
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
        knob.boost
          ? 'world-joystick world-joystick--boost'
          : knob.active
            ? 'world-joystick world-joystick--active'
            : 'world-joystick'
      }
      role="application"
      aria-label={text.joystickLabel}
      onPointerDown={handleDown}
      onPointerMove={handleMove}
      onPointerUp={handleUp}
      onPointerCancel={handleUp}
    >
      <div className="world-joystick-ring" aria-hidden="true" />
      <div
        className="world-joystick-knob"
        aria-hidden="true"
        style={{
          transform: `translate(${knob.x.toFixed(1)}px, ${knob.y.toFixed(1)}px)`,
        }}
      />
      <span className="world-joystick-tag" aria-hidden="true">
        {knob.boost ? text.boostLabel : text.joystickTag}
      </span>
    </div>
  );
}
