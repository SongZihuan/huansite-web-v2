import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, test } from 'node:test';
import {
  documentSurfaceMeta,
  OFFICE_THEME_COLOR,
  resolveDocumentSurface,
} from './document-surface.ts';

const appCss = readFileSync(new URL('../app.css', import.meta.url), 'utf8');

describe('文档表面与 Safari 浏览器栏着色', () => {
  test('命中带 surface=office 的布局路由时解析为 office', () => {
    const surface = resolveDocumentSurface([
      { handle: undefined },
      { handle: { surface: 'office' } },
      { handle: undefined },
    ]);
    assert.equal(surface, 'office');
  });

  test('未声明 surface handle 的官网与 404 路由解析为 site', () => {
    const surface = resolveDocumentSurface([
      { handle: undefined },
      { handle: undefined },
    ]);
    assert.equal(surface, 'site');
  });

  test('office 表面返回 dark color-scheme 与场景底色 theme-color', () => {
    assert.deepEqual(documentSurfaceMeta('office'), {
      surface: 'office',
      colorScheme: 'dark',
      themeColor: OFFICE_THEME_COLOR,
    });
  });

  test('site 表面保持 light dark 且不设置深色 theme-color', () => {
    assert.deepEqual(documentSurfaceMeta('site'), {
      surface: 'site',
      colorScheme: 'light dark',
      themeColor: null,
    });
  });

  test('OFFICE_THEME_COLOR 与 app.css 中的 --bg 令牌一致', () => {
    const match = appCss.match(/--bg:\s*(#[0-9a-fA-F]{6})\s*;/);
    assert.equal(match?.[1]?.toLowerCase(), OFFICE_THEME_COLOR);
  });
});
