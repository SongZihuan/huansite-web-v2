import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { brandCopyEn, navLabelFor, siteUiCopy } from './copy.ts';
import { text as siteUiText } from './text.ts';

describe('siteUiCopy', () => {
  test('zh 时 skip 与既有中文壳层文案一致', () => {
    assert.equal(siteUiCopy('zh').skip, siteUiText.skip);
  });

  test('en 时 privacy 是 Privacy Policy', () => {
    assert.equal(siteUiCopy('en').privacy, 'Privacy Policy');
  });
});

describe('brandCopyEn', () => {
  test('copyrightName 是 Zihuan Song', () => {
    assert.equal(brandCopyEn.copyrightName, 'Zihuan Song');
  });
});

describe('navLabelFor', () => {
  test('zh 时返回传入的中文导航文案', () => {
    assert.equal(navLabelFor('zh', '/businesses', '业务'), '业务');
  });

  test('en 时 /businesses 显示 Products', () => {
    assert.equal(navLabelFor('en', '/businesses', '业务'), 'Products');
  });
});
