import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, test } from 'node:test';

const source = readFileSync(
  new URL('./site-privacy.tsx', import.meta.url),
  'utf8',
);

describe('隐私政策页按语言取正文', () => {
  test('从 privacy 模块引入 privacyFor', () => {
    assert.equal(source.includes("privacyFor } from '#/lib/privacy.ts'"), true);
  });

  test('按 locale 调用 privacyFor', () => {
    assert.equal(source.includes('privacyFor(locale)'), true);
  });

  test('不再引入中文常量 privacy', () => {
    assert.equal(source.includes("privacy } from '#/lib/privacy.ts'"), false);
  });
});
