import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, test } from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  isStoryPanelHidden,
  resolveStoryPanelLayerClass,
  StoryPanel,
} from './story-panel-view.ts';
import { text } from './text.ts';

const appCss = readFileSync(new URL('../../app.css', import.meta.url), 'utf8');

function readRuleBlock(css: string, selector: string): string {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const match = css.match(new RegExp(`(?:^|\\n)${escaped}\\s*\\{([^}]*)\\}`));
  assert.ok(match?.[1], `未找到样式规则 ${selector}`);
  return match[1];
}

function readZIndex(css: string, selector: string): number {
  const block = readRuleBlock(css, selector);
  const match = block.match(/z-index:\s*(\d+)/);
  assert.ok(match?.[1], `样式规则 ${selector} 缺少 z-index`);
  return Number(match[1]);
}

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

describe('isStoryPanelHidden 与 resolveStoryPanelLayerClass 阶段判定', () => {
  test('loading 阶段常规面板（chat / writing）返回 hidden 为 true', () => {
    assert.equal(isStoryPanelHidden('loading'), true);
  });

  test('live 阶段常规面板（chat / writing）返回 hidden 为 false', () => {
    assert.equal(isStoryPanelHidden('live'), false);
  });

  test('fallback 静态降级阶段常规面板返回 hidden 为 false', () => {
    assert.equal(isStoryPanelHidden('fallback'), false);
  });

  test('loading 阶段面板外层类名为 story-panel-layer--loading', () => {
    assert.equal(
      resolveStoryPanelLayerClass('loading'),
      'story-panel-layer story-panel-layer--loading',
    );
  });

  test('live 阶段面板外层类名为 story-panel-layer--ready', () => {
    assert.equal(
      resolveStoryPanelLayerClass('live'),
      'story-panel-layer story-panel-layer--ready',
    );
  });

  test('fallback 阶段面板外层类名为 story-panel-layer--ready', () => {
    assert.equal(
      resolveStoryPanelLayerClass('fallback'),
      'story-panel-layer story-panel-layer--ready',
    );
  });
});

describe('加载层与面板层的堆叠层级与淡入同步约束', () => {
  test('加载层 z-index 高于面板层且低于右上角 HUD，淡出期间面板不会盖在加载层上', () => {
    const loadingZ = readZIndex(appCss, '.story-loading-layer');
    const panelLayerZ = readZIndex(appCss, '.story-panel-layer');
    const hudZ = readZIndex(appCss, '.story-hud');
    assert.equal(loadingZ > panelLayerZ && loadingZ < hudZ, true);
  });

  test('加载层隐藏态在 380ms 淡出结束后再切为 visibility: hidden', () => {
    const block = readRuleBlock(appCss, '.story-loading-layer--hidden');
    assert.equal(
      /opacity:\s*0\b/.test(block) &&
        /visibility:\s*hidden\b/.test(block) &&
        /visibility\s+0s\s+linear\s+380ms/.test(block),
      true,
    );
  });

  test('面板外层在 loading 阶段透明并在进入就绪态时随舞台层以 380ms 淡入', () => {
    const base = readRuleBlock(appCss, '.story-panel-layer');
    const loading = readRuleBlock(appCss, '.story-panel-layer--loading');
    assert.equal(
      /transition:\s*opacity\s+380ms\s+ease/.test(base) &&
        /opacity:\s*0\b/.test(loading),
      true,
    );
  });
});
