import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { StoryExperienceLayers } from './story-experience-layers.ts';

function renderLayers(sceneOn: boolean): string {
  return renderToStaticMarkup(
    createElement(
      StoryExperienceLayers,
      {
        sceneOn,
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

describe('StoryExperienceLayers 降级层无障碍', () => {
  test('sceneOn 为 true 时降级层设置 inert 属性阻止不可见元素聚焦', () => {
    const tag = fallbackTag(renderLayers(true));
    assert.equal(/\binert(?:="")?(?=[\s>])/.test(tag), true);
  });

  test('sceneOn 为 true 时降级层设置 aria-hidden="true"', () => {
    const tag = fallbackTag(renderLayers(true));
    assert.equal(tag.includes('aria-hidden="true"'), true);
  });

  test('sceneOn 为 true 时降级层带视觉隐藏类 story-fallback-layer--sr', () => {
    const tag = fallbackTag(renderLayers(true));
    assert.equal(tag.includes('story-fallback-layer--sr'), true);
  });

  test('sceneOn 为 false 时降级层不设置 inert 属性', () => {
    const tag = fallbackTag(renderLayers(false));
    assert.equal(/\binert\b/.test(tag), false);
  });

  test('sceneOn 为 false 时降级层不设置 aria-hidden 属性', () => {
    const tag = fallbackTag(renderLayers(false));
    assert.equal(tag.includes('aria-hidden'), false);
  });

  test('sceneOn 为 false 时降级层不带 story-fallback-layer--sr 类且可见', () => {
    const tag = fallbackTag(renderLayers(false));
    assert.equal(tag.includes('story-fallback-layer--sr'), false);
  });

  test('sceneOn 为 false 时不渲染 3D 舞台子节点', () => {
    const html = renderLayers(false);
    assert.equal(html.includes('data-stage="office"'), false);
  });

  test('sceneOn 为 true 时渲染 3D 舞台子节点', () => {
    const html = renderLayers(true);
    assert.equal(html.includes('data-stage="office"'), true);
  });
});
