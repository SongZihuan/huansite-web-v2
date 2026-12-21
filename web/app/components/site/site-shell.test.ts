import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, test } from 'node:test';

const appCss = readFileSync(new URL('../../app.css', import.meta.url), 'utf8');

function readRuleBlock(css: string, selector: string): string {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const match = css.match(new RegExp(`(?:^|\\n)${escaped}\\s*\\{([^}]*)\\}`));
  assert.ok(match?.[1], `未找到样式规则 ${selector}`);
  return match[1];
}

describe('官网主导航办公室项样式', () => {
  test('app.css 不含 retro-nav-office 选择器', () => {
    assert.equal(appCss.includes('retro-nav-office'), false);
  });

  test('官网主导航默认链接规则不含橙色背景', () => {
    const block = readRuleBlock(appCss, '.retro-site .retro-mainnav a');
    assert.equal(/orange/i.test(block), false);
  });
});
