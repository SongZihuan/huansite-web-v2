import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import {
  dispatchStoryKeyDown,
  type KeyboardBridgeParams,
  type StoryKeyEventLike,
} from './story-keyboard.ts';

function makeKeyEvent(
  overrides: Partial<StoryKeyEventLike> = {},
): StoryKeyEventLike & { prevented: boolean } {
  const event = {
    key: 'Escape',
    code: 'Escape',
    defaultPrevented: false,
    metaKey: false,
    ctrlKey: false,
    altKey: false,
    target: null,
    prevented: false,
    preventDefault() {
      event.prevented = true;
      event.defaultPrevented = true;
    },
    ...overrides,
  };
  return event;
}

function makeParams(
  overrides: Partial<KeyboardBridgeParams> = {},
): KeyboardBridgeParams {
  return {
    enabled: true,
    stage: 'projects',
    deskSubPhase: 'ready',
    controlMode: 'free',
    focus: null,
    nearby: null,
    pressedKeysRef: { current: new Set<string>() },
    onSyncKeys: () => {},
    onSkipIntro: () => {},
    onStartPortal: () => {},
    onInteractTrigger: () => {},
    onEscape: () => {},
    ...overrides,
  };
}

describe('story-keyboard 3D 体验键盘事件分发', () => {
  test('projects 阶段焦点在面板外按 Escape 时阻止默认行为并触发一次 onEscape', () => {
    let escapeCalls = 0;
    const event = makeKeyEvent({ key: 'Escape', code: 'Escape' });
    dispatchStoryKeyDown(
      event,
      makeParams({
        stage: 'projects',
        onEscape: () => {
          escapeCalls += 1;
        },
      }),
    );
    assert.equal(escapeCalls, 1);
    assert.equal(event.prevented, true);
  });

  test('Escape 已被 StoryPanel 或菜单 preventDefault 时不再重复触发 onEscape', () => {
    let escapeCalls = 0;
    const event = makeKeyEvent({
      key: 'Escape',
      code: 'Escape',
      defaultPrevented: true,
    });
    dispatchStoryKeyDown(
      event,
      makeParams({
        stage: 'projects',
        onEscape: () => {
          escapeCalls += 1;
        },
      }),
    );
    assert.equal(escapeCalls, 0);
  });

  test('projects 阶段非 Escape 按键不触发 onEscape', () => {
    let escapeCalls = 0;
    const event = makeKeyEvent({ key: 'Enter', code: 'Enter' });
    dispatchStoryKeyDown(
      event,
      makeParams({
        stage: 'projects',
        onEscape: () => {
          escapeCalls += 1;
        },
      }),
    );
    assert.equal(escapeCalls, 0);
    assert.equal(event.prevented, false);
  });
});
