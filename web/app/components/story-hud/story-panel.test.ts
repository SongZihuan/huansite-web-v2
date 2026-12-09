import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { StoryPanel } from './story-panel-view.ts';
import { text } from './text.ts';

function renderPanel(opts: {
  variant: 'chat' | 'projects' | 'writing';
  hidden?: boolean;
  className?: string;
}): string {
  return renderToStaticMarkup(
    createElement(
      StoryPanel,
      {
        variant: opts.variant,
        labelledBy: 'panel-title',
        hidden: opts.hidden,
        className: opts.className,
        onClose: () => {},
      },
      createElement('h1', { id: 'panel-title' }, '面板标题'),
      createElement('button', { type: 'button' }, '内部控件'),
    ),
  );
}

function matchSectionTag(html: string): string {
  const match = html.match(/<section[^>]*>/);
  assert.ok(match, '未找到 StoryPanel 的 section 标签');
  return match[0];
}

function hasInert(tag: string): boolean {
  return /\binert(?:="")?(?=[\s>])/.test(tag);
}

describe('StoryPanel 隐藏态与无障碍属性', () => {
  test('hidden 为 true 时 section 设置 inert 以阻止面板及内部控件进入 Tab 顺序', () => {
    const tag = matchSectionTag(
      renderPanel({
        variant: 'projects',
        className: 'story-panel--monitor',
        hidden: true,
      }),
    );
    assert.equal(hasInert(tag), true);
  });

  test('hidden 为 true 时 section 设置 aria-hidden="true" 对读屏隐藏', () => {
    const tag = matchSectionTag(
      renderPanel({
        variant: 'projects',
        className: 'story-panel--monitor',
        hidden: true,
      }),
    );
    assert.equal(tag.includes('aria-hidden="true"'), true);
  });

  test('hidden 为 false 时 section 不含 inert 与 aria-hidden，恢复聚焦与读屏', () => {
    const tag = matchSectionTag(
      renderPanel({
        variant: 'projects',
        className: 'story-panel--monitor',
        hidden: false,
      }),
    );
    assert.equal(!hasInert(tag) && !tag.includes('aria-hidden'), true);
  });

  test('未传 hidden 的常规面板（chat / writing）默认不含 inert 与 aria-hidden', () => {
    const chatTag = matchSectionTag(renderPanel({ variant: 'chat' }));
    const writingTag = matchSectionTag(renderPanel({ variant: 'writing' }));
    assert.equal(
      !hasInert(chatTag) &&
        !chatTag.includes('aria-hidden') &&
        !hasInert(writingTag) &&
        !writingTag.includes('aria-hidden'),
      true,
    );
  });

  test('关闭按钮具备来自 text.close 的可访问名称', () => {
    const html = renderPanel({ variant: 'projects', hidden: false });
    assert.equal(html.includes(`aria-label="${text.close}"`), true);
  });
});
