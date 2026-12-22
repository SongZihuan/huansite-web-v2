import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { isCompactSideScreen, sideScreenLayout } from './screen-layout.ts';

describe('3D 副屏窄屏可读性排版', () => {
  test('390×844 手机竖屏启用紧凑放大布局', () => {
    assert.equal(isCompactSideScreen(390, 844), true);
  });

  test('1440×900 桌面宽屏使用标准双段布局', () => {
    assert.equal(isCompactSideScreen(1440, 900), false);
  });

  test('紧凑模式显著放大标签、日期范围、截至日期与星期轴字号', () => {
    const desktop = sideScreenLayout(false);
    const mobile = sideScreenLayout(true);
    assert.equal(
      mobile.handleSize >= 24 &&
        mobile.dateSize >= 24 &&
        mobile.rangeSize >= 22 &&
        mobile.weekdaySize >= 24 &&
        mobile.handleSize > desktop.handleSize &&
        mobile.dateSize > desktop.dateSize &&
        mobile.weekdaySize > desktop.weekdaySize,
      true,
    );
  });

  test('紧凑模式单段热力图宽度不超出 480px 副屏卡片边界', () => {
    const mobile = sideScreenLayout(true);
    const pitch = mobile.cellSize + mobile.cellGap;
    const rightEdge =
      mobile.gridX + mobile.heatmapCols * pitch - mobile.cellGap;
    assert.equal(rightEdge <= 456, true);
  });
});
