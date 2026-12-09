import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  resolveLayerVisibility,
  resolveStoryLayerPhase,
  StoryExperienceLayers,
  type StoryLayerPhase,
} from './story-experience-layers.ts';
import { text } from './text.ts';

function renderLayers(opts: {
  phase: StoryLayerPhase;
  mountStage: boolean;
}): string {
  return renderToStaticMarkup(
    createElement(
      StoryExperienceLayers,
      {
        ...opts,
        loadingLabel: text.loadingLabel,
        fallback: createElement(
          'a',
          { href: '/office/chat' },
          '静态入口对话链接',
        ),
      },
      createElement('section', { 'data-stage': 'office' }, '3D 舞台'),
    ),
  );
}

function matchLayerTag(html: string, baseClass: string): string {
  const match = html.match(
    new RegExp(`<div[^>]*class="${baseClass}[^"]*"[^>]*>`),
  );
  assert.ok(match, `未找到 ${baseClass} 容器`);
  return match[0];
}

function hasInert(tag: string): boolean {
  return /\binert(?:="")?(?=[\s>])/.test(tag);
}

describe('resolveStoryLayerPhase 阶段解析纯函数', () => {
  test('能力未检测完时返回 loading', () => {
    assert.equal(
      resolveStoryLayerPhase({
        checked: false,
        canRender: false,
        sceneFailed: false,
        sceneReady: false,
      }),
      'loading',
    );
  });

  test('支持 3D 但首帧未就绪时返回 loading', () => {
    assert.equal(
      resolveStoryLayerPhase({
        checked: true,
        canRender: true,
        sceneFailed: false,
        sceneReady: false,
      }),
      'loading',
    );
  });

  test('支持 3D 且首帧就绪时返回 live', () => {
    assert.equal(
      resolveStoryLayerPhase({
        checked: true,
        canRender: true,
        sceneFailed: false,
        sceneReady: true,
      }),
      'live',
    );
  });

  test('能力检测不支持 3D 时返回 fallback', () => {
    assert.equal(
      resolveStoryLayerPhase({
        checked: true,
        canRender: false,
        sceneFailed: false,
        sceneReady: false,
      }),
      'fallback',
    );
  });

  test('运行期出错或上下文丢失时优先返回 fallback', () => {
    assert.equal(
      resolveStoryLayerPhase({
        checked: true,
        canRender: true,
        sceneFailed: true,
        sceneReady: true,
      }),
      'fallback',
    );
  });
});

describe('resolveLayerVisibility 三层互斥可见性纯函数', () => {
  test('loading 阶段仅加载层可见，舞台层与静态层均为隐藏', () => {
    const vis = resolveLayerVisibility('loading');
    assert.deepEqual(
      [vis.stageHidden, vis.loadingHidden, vis.fallbackHidden],
      [true, false, true],
    );
  });

  test('live 阶段仅 3D 舞台层可见，加载层与静态层均为隐藏', () => {
    const vis = resolveLayerVisibility('live');
    assert.deepEqual(
      [vis.stageHidden, vis.loadingHidden, vis.fallbackHidden],
      [false, true, true],
    );
  });

  test('fallback 阶段仅静态降级层可见，舞台层与加载层均为隐藏', () => {
    const vis = resolveLayerVisibility('fallback');
    assert.deepEqual(
      [vis.stageHidden, vis.loadingHidden, vis.fallbackHidden],
      [true, true, false],
    );
  });
});

describe('StoryExperienceLayers 固定容器三层无障碍与过渡', () => {
  test('loading 阶段加载层可见且展示 text.loadingLabel，不设 inert 与 aria-hidden', () => {
    const html = renderLayers({ phase: 'loading', mountStage: true });
    const tag = matchLayerTag(html, 'story-loading-layer');
    assert.equal(
      tag.includes('story-loading-layer--visible') &&
        !hasInert(tag) &&
        !tag.includes('aria-hidden') &&
        html.includes(text.loadingLabel),
      true,
    );
  });

  test('loading 阶段 3D 舞台层处于 loading 且设置 inert 与 aria-hidden="true"', () => {
    const tag = matchLayerTag(
      renderLayers({ phase: 'loading', mountStage: true }),
      'story-stage-layer',
    );
    assert.equal(
      tag.includes('story-stage-layer--loading') &&
        hasInert(tag) &&
        tag.includes('aria-hidden="true"'),
      true,
    );
  });

  test('loading 阶段静态降级层处于 hidden 且设置 inert 与 aria-hidden="true"', () => {
    const tag = matchLayerTag(
      renderLayers({ phase: 'loading', mountStage: true }),
      'story-fallback-layer',
    );
    assert.equal(
      tag.includes('story-fallback-layer--hidden') &&
        hasInert(tag) &&
        tag.includes('aria-hidden="true"'),
      true,
    );
  });

  test('live 阶段 3D 舞台层切为 ready 且移除 inert 与 aria-hidden', () => {
    const tag = matchLayerTag(
      renderLayers({ phase: 'live', mountStage: true }),
      'story-stage-layer',
    );
    assert.equal(
      tag.includes('story-stage-layer--ready') &&
        !hasInert(tag) &&
        !tag.includes('aria-hidden'),
      true,
    );
  });

  test('live 阶段加载层切为 hidden 并设置 inert 与 aria-hidden="true"', () => {
    const tag = matchLayerTag(
      renderLayers({ phase: 'live', mountStage: true }),
      'story-loading-layer',
    );
    assert.equal(
      tag.includes('story-loading-layer--hidden') &&
        hasInert(tag) &&
        tag.includes('aria-hidden="true"'),
      true,
    );
  });

  test('live 阶段静态降级层保持 hidden 而非 1px sr-only，并设置 inert 与 aria-hidden="true"', () => {
    const tag = matchLayerTag(
      renderLayers({ phase: 'live', mountStage: true }),
      'story-fallback-layer',
    );
    assert.equal(
      tag.includes('story-fallback-layer--hidden') &&
        !tag.includes('story-fallback-layer--sr') &&
        hasInert(tag) &&
        tag.includes('aria-hidden="true"'),
      true,
    );
  });

  test('fallback 阶段静态降级层切为 visible 且移除 inert 与 aria-hidden', () => {
    const tag = matchLayerTag(
      renderLayers({ phase: 'fallback', mountStage: false }),
      'story-fallback-layer',
    );
    assert.equal(
      tag.includes('story-fallback-layer--visible') &&
        !hasInert(tag) &&
        !tag.includes('aria-hidden'),
      true,
    );
  });

  test('fallback 阶段加载层切为 hidden 并设置 inert 与 aria-hidden="true"', () => {
    const tag = matchLayerTag(
      renderLayers({ phase: 'fallback', mountStage: false }),
      'story-loading-layer',
    );
    assert.equal(
      tag.includes('story-loading-layer--hidden') &&
        hasInert(tag) &&
        tag.includes('aria-hidden="true"'),
      true,
    );
  });

  test('mountStage 为 false 时不渲染 3D 舞台子节点', () => {
    const html = renderLayers({ phase: 'fallback', mountStage: false });
    assert.equal(html.includes('data-stage="office"'), false);
  });

  test('mountStage 为 true 时渲染 3D 舞台子节点', () => {
    const html = renderLayers({ phase: 'live', mountStage: true });
    assert.equal(html.includes('data-stage="office"'), true);
  });
});
