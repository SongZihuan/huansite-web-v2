import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  resolveSiteVerification,
  SiteVerificationMetas,
} from './site-verification.ts';

function render(props: { baidu?: unknown; yandex?: unknown } = {}): string {
  return renderToStaticMarkup(createElement(SiteVerificationMetas, props));
}

const BAIDU =
  '<meta name="baidu-site-verification" content="codeva-qnCTtKVEZc"/>';
const YANDEX = '<meta name="yandex-verification" content="50bb2c463b1d0248"/>';

describe('站长平台验证码解析', () => {
  test('有配置时返回验证码', () => {
    assert.equal(
      resolveSiteVerification('codeva-qnCTtKVEZc'),
      'codeva-qnCTtKVEZc',
    );
    assert.equal(
      resolveSiteVerification('50bb2c463b1d0248'),
      '50bb2c463b1d0248',
    );
  });

  test('未配置、非字符串、空字符串或只有空白时不返回验证码', () => {
    assert.equal(resolveSiteVerification(undefined), undefined);
    assert.equal(resolveSiteVerification(null), undefined);
    assert.equal(resolveSiteVerification(123), undefined);
    assert.equal(resolveSiteVerification(''), undefined);
    assert.equal(resolveSiteVerification('   '), undefined);
  });
});

describe('站长平台验证标签', () => {
  test('两项都有配置时输出百度和 Yandex 验证 meta', () => {
    assert.equal(
      render({ baidu: 'codeva-qnCTtKVEZc', yandex: '50bb2c463b1d0248' }),
      BAIDU + YANDEX,
    );
  });

  test('只有百度配置时只输出百度验证 meta', () => {
    assert.equal(
      render({ baidu: 'codeva-qnCTtKVEZc', yandex: undefined }),
      BAIDU,
    );
  });

  test('只有 Yandex 配置时只输出 Yandex 验证 meta', () => {
    assert.equal(
      render({ baidu: undefined, yandex: '50bb2c463b1d0248' }),
      YANDEX,
    );
  });

  test('未配置时不输出标签', () => {
    assert.equal(render({ baidu: undefined, yandex: undefined }), '');
  });

  test('配置为空字符串、只有空白或非字符串时不输出标签', () => {
    assert.equal(render({ baidu: '', yandex: '   ' }), '');
    assert.equal(render({ baidu: 42, yandex: null }), '');
  });

  test('默认读取站点配置，输出百度和 Yandex 给的验证码', () => {
    assert.equal(render(), BAIDU + YANDEX);
  });
});
