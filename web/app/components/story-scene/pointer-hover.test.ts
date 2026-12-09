import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import {
  clearPointerHover,
  enterPointerHover,
  INITIAL_POINTER_HOVER_STATE,
  reconcilePointerHover,
} from './pointer-hover.ts';

describe('pointer-hover 3D 悬停状态清理纯函数', () => {
  test('指针移入 computer 时进入悬停态、光标设为 pointer 并通知 computer', () => {
    const effect = enterPointerHover(INITIAL_POINTER_HOVER_STATE, 'computer');
    assert.deepEqual(effect, {
      state: { hovered: true, target: 'computer' },
      hoveredChanged: true,
      cursor: 'pointer',
      hoverTargetNotification: 'computer',
    });
  });

  test('悬停 computer 期间进入 projects（target 置空）时清空悬停态、恢复默认光标并通知 null', () => {
    const entered = enterPointerHover(INITIAL_POINTER_HOVER_STATE, 'computer');
    const deactivated = reconcilePointerHover(entered.state, false, null);
    assert.deepEqual(deactivated, {
      state: { hovered: false, target: null },
      hoveredChanged: true,
      cursor: '',
      hoverTargetNotification: null,
    });
  });

  test('退出 projects 恢复 computer 可交互后保持未悬停且不修改光标', () => {
    const entered = enterPointerHover(INITIAL_POINTER_HOVER_STATE, 'computer');
    const deactivated = reconcilePointerHover(entered.state, false, null);
    const reactivated = reconcilePointerHover(
      deactivated.state,
      true,
      'computer',
    );
    assert.deepEqual(reactivated, {
      state: { hovered: false, target: null },
      hoveredChanged: false,
      cursor: null,
      hoverTargetNotification: undefined,
    });
  });

  test('未悬停的物体被禁用时保持 cursor 为 null，不干扰其他物体的悬停光标', () => {
    const effect = reconcilePointerHover(
      INITIAL_POINTER_HOVER_STATE,
      false,
      null,
    );
    assert.deepEqual(effect, {
      state: { hovered: false, target: null },
      hoveredChanged: false,
      cursor: null,
      hoverTargetNotification: undefined,
    });
  });

  test('悬停中的物体卸载或移出时恢复默认光标并通知 null', () => {
    const entered = enterPointerHover(INITIAL_POINTER_HOVER_STATE, 'frontdesk');
    const cleared = clearPointerHover(entered.state);
    assert.deepEqual(cleared, {
      state: { hovered: false, target: null },
      hoveredChanged: true,
      cursor: '',
      hoverTargetNotification: null,
    });
  });

  test('未悬停的物体卸载时保持无副作用，不误清空其他物体光标', () => {
    const cleared = clearPointerHover(INITIAL_POINTER_HOVER_STATE);
    assert.deepEqual(cleared, {
      state: { hovered: false, target: null },
      hoveredChanged: false,
      cursor: null,
      hoverTargetNotification: undefined,
    });
  });

  test('悬停中目标切换为另一物体时清理旧悬停态并恢复默认光标', () => {
    const entered = enterPointerHover(
      INITIAL_POINTER_HOVER_STATE,
      'business:demo',
    );
    const switched = reconcilePointerHover(
      entered.state,
      true,
      'business:other',
    );
    assert.deepEqual(switched, {
      state: { hovered: false, target: null },
      hoveredChanged: true,
      cursor: '',
      hoverTargetNotification: null,
    });
  });
});
