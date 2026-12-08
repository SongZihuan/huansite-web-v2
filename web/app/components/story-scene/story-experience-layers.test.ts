import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { StoryExperienceLayers } from './story-experience-layers.ts';

function renderLayers(opts: {
  sceneOn: boolean;
  sceneReady?: boolean;
  fallbackSettled?: boolean;
}): string {
  return renderToStaticMarkup(
    createElement(
      StoryExperienceLayers,
      {
        ...opts,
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

function fallbackTag(html: string): string {
  const match = html.match(/<div[^>]*class="story-fallback-layer[^"]*"[^>]*>/);
  assert.ok(match, '未找到 story-fallback-layer 容器');
  return match[0];
}

function stageLayerTag(html: string): string {
  const match = html.match(/<div[^>]*class="story-stage-layer[^"]*"[^>]*>/);
  assert.ok(match, '未找到 story-stage-layer 容器');
  return match[0];
}

describe('StoryExperienceLayers 降级层无障碍与首帧过渡', () => {
  test('sceneOn 为 true 且已就绪时降级层设置 inert 属性阻止不可见元素聚焦', () => {
    const tag = fallbackTag(renderLayers({ sceneOn: true }));
    assert.equal(/\binert(?:="")?(?=[\s>])/.test(tag), true);
  });

  test('sceneOn 为 true 且已就绪时降级层设置 aria-hidden="true"', () => {
    const tag = fallbackTag(renderLayers({ sceneOn: true }));
    assert.equal(tag.includes('aria-hidden="true"'), true);
  });

  test('sceneOn 为 true 且过渡结束时降级层带视觉隐藏类 story-fallback-layer--sr', () => {
    const tag = fallbackTag(
      renderLayers({ sceneOn: true, sceneReady: true, fallbackSettled: true }),
    );
    assert.equal(tag.includes('story-fallback-layer--sr'), true);
  });

  test('sceneOn 为 true 且正在淡出时降级层带过渡类 story-fallback-layer--fading', () => {
    const tag = fallbackTag(
      renderLayers({ sceneOn: true, sceneReady: true, fallbackSettled: false }),
    );
    assert.equal(tag.includes('story-fallback-layer--fading'), true);
  });

  test('sceneOn 为 true 但首帧未就绪时降级层保持可见且不设置 inert', () => {
    const tag = fallbackTag(renderLayers({ sceneOn: true, sceneReady: false }));
    assert.equal(/\binert\b/.test(tag), false);
  });

  test('sceneOn 为 true 但首帧未就绪时 3D 舞台层处于 loading 且设置 inert', () => {
    const tag = stageLayerTag(
      renderLayers({ sceneOn: true, sceneReady: false }),
    );
    assert.equal(
      tag.includes('story-stage-layer--loading') &&
        /\binert(?:="")?(?=[\s>])/.test(tag),
      true,
    );
  });

  test('sceneOn 为 true 且首帧就绪后 3D 舞台层切为 ready 且移除 inert', () => {
    const tag = stageLayerTag(
      renderLayers({ sceneOn: true, sceneReady: true }),
    );
    assert.equal(
      tag.includes('story-stage-layer--ready') && !/\binert\b/.test(tag),
      true,
    );
  });

  test('sceneOn 为 false 时降级层不设置 inert 属性', () => {
    const tag = fallbackTag(renderLayers({ sceneOn: false }));
    assert.equal(/\binert\b/.test(tag), false);
  });

  test('sceneOn 为 false 时降级层不设置 aria-hidden 属性', () => {
    const tag = fallbackTag(renderLayers({ sceneOn: false }));
    assert.equal(tag.includes('aria-hidden'), false);
  });

  test('sceneOn 为 false 时降级层不带隐藏类且可见', () => {
    const tag = fallbackTag(renderLayers({ sceneOn: false }));
    assert.equal(tag.includes('story-fallback-layer--'), false);
  });

  test('sceneOn 为 false 时不渲染 3D 舞台子节点', () => {
    const html = renderLayers({ sceneOn: false });
    assert.equal(html.includes('data-stage="office"'), false);
  });

  test('sceneOn 为 true 时渲染 3D 舞台子节点', () => {
    const html = renderLayers({ sceneOn: true });
    assert.equal(html.includes('data-stage="office"'), true);
  });
});
