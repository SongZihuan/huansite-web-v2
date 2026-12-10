import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import {
  createFinderInfoState,
  FINDER_COMPACT_MAX_WIDTH,
  FINDER_SHORT_MAX_HEIGHT,
  isFinderInfoCollapsible,
  resolveFinderInfoExpanded,
  syncFinderInfoViewport,
  toggleFinderInfoExpanded,
} from './finder-info-state.ts';

describe('访达简介区折叠与展开状态纯函数', () => {
  test('仅在宽度不超过 640px 的有效视口启用折叠模式，桌面 1440 与 iPad 1024 不启用', () => {
    assert.equal(isFinderInfoCollapsible(390), true);
    assert.equal(isFinderInfoCollapsible(FINDER_COMPACT_MAX_WIDTH), true);
    assert.equal(isFinderInfoCollapsible(FINDER_COMPACT_MAX_WIDTH + 1), false);
    assert.equal(isFinderInfoCollapsible(1024), false);
    assert.equal(isFinderInfoCollapsible(1440), false);
    assert.equal(isFinderInfoCollapsible(0), false);
    assert.equal(isFinderInfoCollapsible(Number.NaN), false);
  });

  test('手机横屏等矮屏（高度不超过 500px）也启用折叠模式，iPad 横屏与桌面不启用', () => {
    assert.equal(isFinderInfoCollapsible(844, 390), true);
    assert.equal(isFinderInfoCollapsible(932, 430), true);
    assert.equal(isFinderInfoCollapsible(1024, FINDER_SHORT_MAX_HEIGHT), true);
    assert.equal(isFinderInfoCollapsible(1133, 744), false);
    assert.equal(isFinderInfoCollapsible(1440, 900), false);
    assert.equal(isFinderInfoCollapsible(1024, 0), false);
    assert.equal(isFinderInfoCollapsible(1024, Number.NaN), false);
  });

  test('竖屏转横屏时进入折叠模式并默认收起，横屏内保留用户已展开的选择', () => {
    const portrait = createFinderInfoState(true);
    const landscape = syncFinderInfoViewport(portrait, 844, 390);
    assert.strictEqual(landscape, portrait);

    const desktop = createFinderInfoState(false);
    const toLandscape = syncFinderInfoViewport(desktop, 844, 390);
    assert.deepEqual(toLandscape, { collapsible: true, expanded: false });

    const expanded = toggleFinderInfoExpanded(toLandscape);
    assert.strictEqual(syncFinderInfoViewport(expanded, 932, 430), expanded);

    const backToDesktop = syncFinderInfoViewport(expanded, 1440, 900);
    assert.deepEqual(backToDesktop, { collapsible: false, expanded: true });
  });

  test('窄屏初始状态默认收起，桌面与 iPad 初始状态默认展开', () => {
    assert.deepEqual(createFinderInfoState(true), {
      collapsible: true,
      expanded: false,
    });
    assert.deepEqual(createFinderInfoState(false), {
      collapsible: false,
      expanded: true,
    });
  });

  test('窄屏下可反复切换展开与收起，非折叠模式下切换调用保持展开不变', () => {
    const mobile = createFinderInfoState(true);
    const expanded = toggleFinderInfoExpanded(mobile);
    assert.deepEqual(expanded, { collapsible: true, expanded: true });

    const collapsedAgain = toggleFinderInfoExpanded(expanded);
    assert.deepEqual(collapsedAgain, { collapsible: true, expanded: false });

    const desktop = createFinderInfoState(false);
    assert.strictEqual(toggleFinderInfoExpanded(desktop), desktop);
  });

  test('同断点内视口微调保留用户已展开的选择，跨断点切换时重置为目标默认态', () => {
    const mobileExpanded = toggleFinderInfoExpanded(
      createFinderInfoState(true),
    );
    const stillMobile = syncFinderInfoViewport(mobileExpanded, 430);
    assert.strictEqual(stillMobile, mobileExpanded);

    const toIpad = syncFinderInfoViewport(mobileExpanded, 1024);
    assert.deepEqual(toIpad, { collapsible: false, expanded: true });

    const backToPhone = syncFinderInfoViewport(toIpad, 390);
    assert.deepEqual(backToPhone, { collapsible: true, expanded: false });
  });

  test('未水合（SSR 或无 JS）时即使处于窄屏状态也解析为展开，水合后按折叠状态解析', () => {
    const mobileCollapsed = createFinderInfoState(true);
    assert.equal(resolveFinderInfoExpanded(mobileCollapsed, false), true);
    assert.equal(resolveFinderInfoExpanded(mobileCollapsed, true), false);

    const mobileExpanded = toggleFinderInfoExpanded(mobileCollapsed);
    assert.equal(resolveFinderInfoExpanded(mobileExpanded, true), true);

    const desktop = createFinderInfoState(false);
    assert.equal(resolveFinderInfoExpanded(desktop, true), true);
  });
});
