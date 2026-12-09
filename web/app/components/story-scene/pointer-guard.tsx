/**
 * 依赖输入：R3F Canvas 的 DOM 元素与 ThreeEvent 指针事件。
 * 目标输出：在 Canvas 级别统一追踪指针按下坐标、时间、峰值位移与多指状态，
 *   向场景内所有可交互网格提供 isPointerClick 判定函数，防止拖动旋转或三指拖动误触点击。
 * 任务边界：只做指针手势采集与上下文分发，不控制相机或触发业务逻辑。
 */
import { type ThreeEvent, useThree } from '@react-three/fiber';
import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useRef,
} from 'react';
import { isClickGesture } from '#/lib/pointer-gesture.ts';

type ActivePointer = {
  readonly startX: number;
  readonly startY: number;
  readonly startTimeMs: number;
  maxDist: number;
  multiTouch: boolean;
};

type CompletedPointer = {
  readonly pointerId: number;
  readonly startX: number;
  readonly startY: number;
  readonly startTimeMs: number;
  readonly maxDist: number;
  readonly multiTouch: boolean;
  readonly endedAtMs: number;
};

type PointerGuardCheck = (event: ThreeEvent<PointerEvent>) => boolean;

function fallbackCheck(event: ThreeEvent<PointerEvent>): boolean {
  if (event.button !== 0) return false;
  return isClickGesture({
    startX: event.clientX,
    startY: event.clientY,
    endX: event.clientX,
    endY: event.clientY,
    startTimeMs: 0,
    endTimeMs: 0,
    deltaPx: event.delta,
  });
}

const PointerGuardContext = createContext<PointerGuardCheck>(fallbackCheck);

function recordPointerDown(
  active: Map<number, ActivePointer>,
  e: PointerEvent,
): void {
  if (e.pointerType === 'mouse' && e.button !== 0) return;
  const isMulti = active.size > 0;
  if (isMulti) {
    for (const item of active.values()) {
      item.multiTouch = true;
    }
  }
  active.set(e.pointerId, {
    startX: e.clientX,
    startY: e.clientY,
    startTimeMs: performance.now(),
    maxDist: 0,
    multiTouch: isMulti,
  });
}

function recordPointerMove(
  active: Map<number, ActivePointer>,
  e: PointerEvent,
): void {
  const rec = active.get(e.pointerId);
  if (!rec) return;
  const dist = Math.hypot(e.clientX - rec.startX, e.clientY - rec.startY);
  if (dist > rec.maxDist) rec.maxDist = dist;
}

function finishPointerRecord(
  active: Map<number, ActivePointer>,
  e: PointerEvent,
): CompletedPointer | null {
  const rec = active.get(e.pointerId);
  if (!rec) return null;
  const dist = Math.hypot(e.clientX - rec.startX, e.clientY - rec.startY);
  active.delete(e.pointerId);
  return {
    pointerId: e.pointerId,
    startX: rec.startX,
    startY: rec.startY,
    startTimeMs: rec.startTimeMs,
    maxDist: Math.max(rec.maxDist, dist),
    multiTouch: rec.multiTouch,
    endedAtMs: performance.now(),
  };
}

export function PointerGestureGuard(props: { children: ReactNode }) {
  const domElement = useThree((state) => state.gl.domElement);
  const activeRef = useRef(new Map<number, ActivePointer>());
  const lastCompletedRef = useRef<CompletedPointer | null>(null);

  useEffect(() => {
    const active = activeRef.current;
    const onDown = (e: PointerEvent) => recordPointerDown(active, e);
    const onMove = (e: PointerEvent) => recordPointerMove(active, e);
    const onEnd = (e: PointerEvent) => {
      const finished = finishPointerRecord(active, e);
      if (finished) lastCompletedRef.current = finished;
    };

    domElement.addEventListener('pointerdown', onDown, true);
    window.addEventListener('pointermove', onMove, true);
    window.addEventListener('pointerup', onEnd);
    window.addEventListener('pointercancel', onEnd);

    return () => {
      domElement.removeEventListener('pointerdown', onDown, true);
      window.removeEventListener('pointermove', onMove, true);
      window.removeEventListener('pointerup', onEnd);
      window.removeEventListener('pointercancel', onEnd);
      active.clear();
    };
  }, [domElement]);

  const checkClick = useCallback<PointerGuardCheck>((event) => {
    if (event.nativeEvent.pointerType === 'mouse' && event.button !== 0) {
      return false;
    }
    const now = performance.now();
    const rec = activeRef.current.get(event.pointerId);
    if (rec) {
      return isClickGesture({
        startX: rec.startX,
        startY: rec.startY,
        endX: event.clientX,
        endY: event.clientY,
        startTimeMs: rec.startTimeMs,
        endTimeMs: now,
        deltaPx: event.delta,
        maxDistancePx: rec.maxDist,
        multiTouch: rec.multiTouch,
      });
    }
    const last = lastCompletedRef.current;
    if (
      last &&
      last.pointerId === event.pointerId &&
      now - last.endedAtMs < 120
    ) {
      return isClickGesture({
        startX: last.startX,
        startY: last.startY,
        endX: event.clientX,
        endY: event.clientY,
        startTimeMs: last.startTimeMs,
        endTimeMs: last.endedAtMs,
        deltaPx: event.delta,
        maxDistancePx: last.maxDist,
        multiTouch: last.multiTouch,
      });
    }
    return fallbackCheck(event);
  }, []);

  return (
    <PointerGuardContext.Provider value={checkClick}>
      {props.children}
    </PointerGuardContext.Provider>
  );
}

export function usePointerClickCheck(): PointerGuardCheck {
  return useContext(PointerGuardContext);
}
