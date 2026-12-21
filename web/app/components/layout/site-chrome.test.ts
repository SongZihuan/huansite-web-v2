import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  SiteChromeShell,
  shouldRenderSiteChromeBars,
} from './site-chrome-shell.ts';
import { text } from './text.ts';

const officialNav = {
  label: text.officialNavLabel,
  links: [
    { href: '/', label: '首页' },
    { href: '/about', label: '关于' },
    { href: '/businesses', label: '业务' },
    { href: '/projects', label: '项目' },
    { href: '/writing', label: '文章' },
    { href: '/privacy', label: text.privacy },
  ],
};

function renderShell(variant: 'default' | 'narrow' | 'world'): string {
  return renderToStaticMarkup(
    createElement(
      SiteChromeShell,
      {
        variant,
        skipLabel: text.skip,
        header: createElement('header', { className: 'site-header' }, '顶栏'),
        footer: createElement('footer', { className: 'site-footer' }, '底栏'),
        officialNav,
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

  test('world 变体在 main 之前渲染带 aria-label 的官网导航', () => {
    const html = renderShell('world');
    const navAt = html.indexOf(
      `<nav class="official-nav" aria-label="${text.officialNavLabel}">`,
    );
    assert.equal(navAt >= 0 && navAt < html.indexOf('<main'), true);
  });

  test('world 变体的官网导航含首页、关于、业务、项目、文章、隐私政策链接', () => {
    const html = renderShell('world');
    for (const link of officialNav.links) {
      assert.equal(
        html.includes(`<a href="${link.href}">${link.label}</a>`),
        true,
        link.href,
      );
    }
  });

  test('world 变体的官网导航不在 aria-hidden 或 inert 容器里', () => {
    const html = renderShell('world');
    const beforeNav = html.slice(0, html.indexOf('<nav'));
    assert.equal(/aria-hidden|inert/.test(beforeNav), false);
  });

  test('default 变体不渲染官网导航', () => {
    assert.equal(renderShell('default').includes('official-nav'), false);
  });

  test('shouldRenderSiteChromeBars 仅对 world 返回 false', () => {
    assert.equal(shouldRenderSiteChromeBars('world'), false);
    assert.equal(shouldRenderSiteChromeBars('default'), true);
    assert.equal(shouldRenderSiteChromeBars('narrow'), true);
  });
});
