import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { StoryHud } from './story-hud-bar.ts';

function renderHud(showModeToggle: boolean, fixedCamera: boolean): string {
  return renderToStaticMarkup(
    createElement(StoryHud, {
      currentPath: '/office/floor',
      showModeToggle,
      fixedCamera,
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

  test('大厅右上角只渲染镜头切换按钮与导航菜单按钮', () => {
    const html = renderHud(true, false);
    assert.equal(
      html.includes('story-mode-toggle') && html.includes('story-menu-toggle'),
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
});
