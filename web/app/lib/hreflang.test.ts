import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import {
  hasEnglishAlternate,
  hreflangLinks,
  isUntranslatedEnglishArticle,
} from './hreflang.ts';

describe('hreflangLinks', () => {
  test('/about 输出 zh-CN、en 与 x-default', () => {
    assert.deepEqual(
      hreflangLinks('/about').map((link) => link.hrefLang),
      ['zh-CN', 'en', 'x-default'],
    );
  });

  test('/about 的 en 指向 /en/about', () => {
    assert.equal(
      hreflangLinks('/about').find((link) => link.hrefLang === 'en')?.href,
      'https://song-zh.com/en/about',
    );
  });

  test('/about 的 x-default 指向中文页', () => {
    assert.equal(
      hreflangLinks('/about').find((link) => link.hrefLang === 'x-default')
        ?.href,
      'https://song-zh.com/about',
    );
  });

  test('/office 输出 zh-CN、en 与 x-default', () => {
    assert.deepEqual(
      hreflangLinks('/office').map((link) => link.hrefLang),
      ['zh-CN', 'en', 'x-default'],
    );
  });

  test('/office 的 en 指向 /en/office', () => {
    assert.equal(
      hreflangLinks('/office').find((link) => link.hrefLang === 'en')?.href,
      'https://song-zh.com/en/office',
    );
  });

  test('缺英文稿的中文文章不输出 en', () => {
    assert.equal(
      hreflangLinks('/writing/missing-en', false).some(
        (link) => link.hrefLang === 'en',
      ),
      false,
    );
  });

  test('有英文稿的文章输出 en', () => {
    assert.equal(
      hreflangLinks('/writing/hello', true).some(
        (link) => link.hrefLang === 'en',
      ),
      true,
    );
  });
});

describe('未翻译英文文章', () => {
  test('/en/writing/:slug 在缺英文稿时判定为未翻译', () => {
    assert.equal(
      isUntranslatedEnglishArticle('/en/writing/missing-en', false),
      true,
    );
  });

  test('有英文稿时不是未翻译兜底页', () => {
    assert.equal(
      isUntranslatedEnglishArticle('/en/writing/hello', true),
      false,
    );
  });

  test('办公室有英文对照', () => {
    assert.equal(hasEnglishAlternate('/office'), true);
  });
});
