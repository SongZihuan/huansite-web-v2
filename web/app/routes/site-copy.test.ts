import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { categoryLabelFor, siteTextFor } from './site-copy.ts';
import { siteText } from './site-text.ts';
import { siteTextEn } from './site-text-en.ts';

describe('siteTextFor', () => {
  test('zh 时 aboutHeading 与既有中文页面文案一致', () => {
    assert.equal(siteTextFor('zh').aboutHeading, siteText.aboutHeading);
  });

  test('en 时首页标题是约定的英文 H1', () => {
    assert.equal(
      siteTextEn.homeHeading,
      'Zihuan Song — Open-Source Projects & Technical Writing',
    );
  });

  test('en 时首页横幅读屏文案与英文手写原文一致', () => {
    assert.equal(
      siteTextFor('en').heroHandwriting,
      "Cheung fun! Chow mein!! Come hang out! Please, don't make me beg lol The office is all yours now — I'm taking the leap to go live my best life ~~~ Huan",
    );
  });

  test('zh 时首页横幅读屏文案与既有中文手写原文一致', () => {
    assert.equal(siteTextFor('zh').heroHandwriting, siteText.heroHandwriting);
  });

  test('en 时关于页价值观标题是 Engineering Philosophy', () => {
    assert.equal(siteTextEn.aboutValuesHeading, 'Engineering Philosophy');
  });
});

describe('categoryLabelFor', () => {
  test('en 时编程与开发是 Software Development', () => {
    assert.equal(categoryLabelFor('en', '编程与开发'), 'Software Development');
  });
});
