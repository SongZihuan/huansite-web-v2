import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { DeskSrActions } from './desk-sr-actions.ts';
import { text } from './text.ts';

function renderDeskSrActions(): string {
  return renderToStaticMarkup(
    createElement(DeskSrActions, {
      onStartPortal: () => {},
      onOpenLetter: () => {},
    }),
  );
}

describe('DeskSrActions 工位无障碍等效控件', () => {
  test('渲染带中文 aria-label 的「进入办公室」与「阅读委托信」可聚焦按钮', () => {
    const html = renderDeskSrActions();
    assert.equal(
      html.includes(`aria-label="${text.deskEnterAction}"`) &&
        html.includes(`aria-label="${text.deskLetterAction}"`),
      true,
    );
  });

  test('不再渲染底部大按钮栏 .story-desk-bar 与 .story-btn，仅渲染视觉隐藏的 .story-sr-action', () => {
    const html = renderDeskSrActions();
    assert.equal(
      !html.includes('story-desk-bar') &&
        !html.includes('story-btn') &&
        html.includes('story-sr-action'),
      true,
    );
  });
});
