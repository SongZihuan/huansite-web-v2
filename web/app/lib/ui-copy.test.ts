import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { siteUiCopy } from '../components/site/copy.ts';
import { text as siteUiText } from '../components/site/text.ts';
import { siteTextFor } from '../routes/site-copy.ts';
import { siteText } from '../routes/site-text.ts';
import { siteTextEn } from '../routes/site-text-en.ts';
import {
  brandCopyEn,
  categoryLabelFor,
  navLabelFor,
  valueTitleEn,
} from './ui-copy.ts';

describe('siteUiCopy', () => {
  test('zh 时 skip 与既有中文壳层文案一致', () => {
    assert.equal(siteUiCopy('zh').skip, siteUiText.skip);
  });

  test('en 时 privacy 是 Privacy Policy', () => {
    assert.equal(siteUiCopy('en').privacy, 'Privacy Policy');
  });
});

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

  test('en 时关于页价值观标题是 Engineering Philosophy', () => {
    assert.equal(siteTextEn.aboutValuesHeading, 'Engineering Philosophy');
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

describe('brandCopyEn', () => {
  test('接待员英文名是 Koda', () => {
    assert.equal(brandCopyEn.receptionist, 'Koda');
  });

  test('接待员职务是 Receptionist', () => {
    assert.equal(brandCopyEn.receptionistRole, 'Receptionist');
  });
});

describe('valueTitleEn', () => {
  test('第一条价值观英文是 Elegance over optimization', () => {
    assert.equal(valueTitleEn.优雅胜于优化, 'Elegance over optimization');
  });
});

describe('categoryLabelFor', () => {
  test('en 时编程与开发是 Software Development', () => {
    assert.equal(categoryLabelFor('en', '编程与开发'), 'Software Development');
  });
});
