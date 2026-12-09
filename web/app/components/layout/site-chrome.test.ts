import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  SiteChromeShell,
  shouldRenderSiteChromeBars,
} from './site-chrome-shell.ts';
import { text } from './text.ts';

function renderShell(variant: 'default' | 'narrow' | 'world'): string {
  return renderToStaticMarkup(
    createElement(
      SiteChromeShell,
      {
        variant,
        skipLabel: text.skip,
        header: createElement('header', { className: 'site-header' }, '顶栏'),
        footer: createElement('footer', { className: 'site-footer' }, '底栏'),
      },
      createElement('div', null, '页面正文'),
    ),
  );
}

describe('SiteChrome 沉浸模式顶栏与底栏控制', () => {
  test('world 变体（/office 体验）不渲染站点顶栏', () => {
    const html = renderShell('world');
    assert.equal(html.includes('<header'), false);
  });

  test('world 变体（/office 体验）不渲染站点底栏', () => {
    const html = renderShell('world');
    assert.equal(html.includes('<footer'), false);
  });

  test('world 变体仍保留跳到正文链接与唯一 main 地标', () => {
    const html = renderShell('world');
    assert.equal(
      html.includes(`href="#content"`) && html.includes('<main id="content"'),
      true,
    );
  });

  test('default 变体正常渲染站点顶栏与底栏', () => {
    const html = renderShell('default');
    assert.equal(
      html.includes('<header class="site-header">') &&
        html.includes('<footer class="site-footer">'),
      true,
    );
  });

  test('shouldRenderSiteChromeBars 仅对 world 返回 false', () => {
    assert.equal(shouldRenderSiteChromeBars('world'), false);
    assert.equal(shouldRenderSiteChromeBars('default'), true);
    assert.equal(shouldRenderSiteChromeBars('narrow'), true);
  });
});
