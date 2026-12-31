import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { StoryHud } from './story-hud-bar.ts';
import { text } from './text.ts';

function renderHud(showModeToggle: boolean, overviewCamera: boolean): string {
  return renderToStaticMarkup(
    createElement(StoryHud, {
      currentPath: '/office/floor',
      showModeToggle,
      overviewCamera,
      onToggleMode: () => {},
    }),
  );
}

describe('StoryHud 右上角圆形图标组', () => {
  test('大厅界面不渲染任何已发现计数徽章或数字计数', () => {
    const html = renderHud(true, false);
    assert.equal(
      !html.includes('story-found') &&
        !html.includes('<output') &&
        !/\d+\/\d+/.test(html),
      true,
    );
  });

  test('第三人称模式下镜头切换按钮声明切换到俯视全景且 aria-pressed 为 false', () => {
    const html = renderHud(true, false);
    assert.equal(
      html.includes('aria-pressed="false"') &&
        html.includes(`aria-label="${text.switchToOverview}"`) &&
        html.includes(`title="${text.switchToOverview}"`),
      true,
    );
  });

  test('俯视全景模式下镜头切换按钮声明切换回第三人称且 aria-pressed 为 true', () => {
    const html = renderHud(true, true);
    assert.equal(
      html.includes('aria-pressed="true"') &&
        html.includes(`aria-label="${text.switchToFollow}"`) &&
        html.includes(`title="${text.switchToFollow}"`),
      true,
    );
  });

  test('非大厅场景隐藏镜头切换按钮，仅保留导航菜单按钮', () => {
    const html = renderHud(false, false);
    assert.equal(
      !html.includes('story-mode-toggle') && html.includes('story-menu-toggle'),
      true,
    );
  });

  test('英文大厅镜头切换按钮使用英文 aria-label', () => {
    const html = renderToStaticMarkup(
      createElement(StoryHud, {
        currentPath: '/en/office/floor',
        showModeToggle: true,
        overviewCamera: false,
        onToggleMode: () => {},
      }),
    );
    assert.equal(html.includes('aria-label="Switch to overhead view"'), true);
  });
});
