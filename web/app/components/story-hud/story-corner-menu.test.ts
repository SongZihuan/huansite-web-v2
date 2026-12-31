import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { siteIdentity } from '#/lib/site-identity.ts';
import { officeNavItems } from '#/lib/site-meta.ts';
import {
  getCornerNavLinks,
  getCornerSocialLinks,
  StoryCornerMenu,
} from './story-corner-menu.ts';
import { text } from './text.ts';

function renderMenu(currentPath: string, initialOpen: boolean): string {
  return renderToStaticMarkup(
    createElement(StoryCornerMenu, { currentPath, initialOpen }),
  );
}

describe('StoryCornerMenu 角落圆形导航菜单', () => {
  test('收起状态下按钮声明 aria-expanded="false" 与 aria-controls 且不渲染菜单面板', () => {
    const html = renderMenu('/office/floor', false);
    assert.equal(
      html.includes('aria-expanded="false"') &&
        html.includes('aria-controls=') &&
        !html.includes('<nav'),
      true,
    );
  });

  test('展开状态下按钮声明 aria-expanded="true" 且渲染包含办公室、对话、项目和官网的导航链接', () => {
    const html = renderMenu('/office/floor', true);
    assert.equal(html.includes('aria-expanded="true"'), true);
    for (const item of officeNavItems) {
      assert.equal(
        html.includes(`href="${item.path}"`) && html.includes(item.label),
        true,
      );
    }
    assert.equal(
      html.includes('href="/"') && html.includes(text.officialSite),
      true,
    );
  });

  test('展开后的菜单包含来自内容仓的 GitHub、X 和邮箱外链及中文无障碍名称', () => {
    const html = renderMenu('/office', true);
    assert.equal(
      html.includes(`href="${siteIdentity.github}"`) &&
        html.includes(`aria-label="${text.github}"`),
      true,
    );
    assert.equal(
      html.includes(`href="${siteIdentity.x}"`) &&
        html.includes(`aria-label="${text.x}"`),
      true,
    );
    assert.equal(
      html.includes(`href="${siteIdentity.emailLink}"`) &&
        html.includes(`aria-label="${text.email}"`),
      true,
    );
  });

  test('当前页面链接带有 aria-current="page"', () => {
    const html = renderMenu('/office/chat', true);
    assert.equal(
      html.includes('href="/office/chat"') &&
        html.includes('aria-current="page"'),
      true,
    );
  });

  test('getCornerNavLinks 与 getCornerSocialLinks 均来自统一数据源', () => {
    assert.equal(getCornerNavLinks().length, officeNavItems.length + 1);
    assert.deepEqual(
      getCornerSocialLinks().map((item) => item.href),
      [siteIdentity.github, siteIdentity.x, siteIdentity.emailLink],
    );
  });

  test('英文路径展开菜单含 Office、Chat、Projects、Site 与中文切换', () => {
    const html = renderMenu('/en/office/floor', true);
    assert.equal(html.includes('href="/en/office/floor"'), true);
    assert.equal(html.includes('>Office<'), true);
    assert.equal(html.includes('href="/en/office/chat"'), true);
    assert.equal(html.includes('>Chat<'), true);
    assert.equal(html.includes('href="/en"'), true);
    assert.equal(html.includes('>Site<'), true);
    assert.equal(html.includes('href="/office/floor"'), true);
    assert.equal(html.includes('>中文<'), true);
  });
});
