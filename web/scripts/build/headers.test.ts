import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { assertHashedAssets, headersFile, securityHeaders } from './headers.ts';

describe('安全头', () => {
  test('CSP 允许本站脚本、Cloudflare Web Analytics 与 GA4 必需源，样式允许内联，图片允许同源、data 与 blob', () => {
    const csp = securityHeaders()['Content-Security-Policy'] ?? '';
    assert.equal(
      csp.includes(
        "script-src 'self' https://static.cloudflareinsights.com https://www.googletagmanager.com",
      ),
      true,
    );
    assert.equal(csp.includes("style-src 'self' 'unsafe-inline'"), true);
    assert.equal(
      csp.includes(
        "img-src 'self' data: blob: https://*.google-analytics.com https://www.googletagmanager.com",
      ),
      true,
    );
    assert.equal(
      csp.includes(
        "connect-src 'self' https://cloudflareinsights.com https://analytics.google.com https://*.google-analytics.com https://*.analytics.google.com https://www.googletagmanager.com",
      ),
      true,
    );
    assert.equal(csp.includes('sha256-'), false);
    assert.equal(csp.includes('unsafe-eval'), false);
    assert.equal(csp.includes('nonce-'), false);
    assert.equal(csp.includes('wasm-unsafe-eval'), false);
    assert.equal(csp.includes('challenges.cloudflare.com'), false);
  });

  test('CSP 不含 posthog：采集请求走同域 /hz', () => {
    const csp = securityHeaders()['Content-Security-Policy'] ?? '';
    assert.equal(csp.includes('posthog'), false);
  });

  test('页面的 Cache-Control 是 no-cache', () => {
    assert.equal(headersFile().includes('Cache-Control: no-cache'), true);
  });

  test('HSTS 只有 max-age=86400，不含 includeSubDomains 和 preload', () => {
    assert.equal(
      securityHeaders()['Strict-Transport-Security'],
      'max-age=86400',
    );
  });

  test('HSTS 写在 /* 页面规则里，并且单独占一行', () => {
    const file = headersFile();
    const assetAt = file.indexOf('\n/_h/');
    const page = assetAt === -1 ? file : file.slice(0, assetAt);
    assert.equal(
      page.split('\n').includes('  Strict-Transport-Security: max-age=86400'),
      true,
    );
  });

  test('CSP 行不含 HSTS', () => {
    const csp = headersFile()
      .split('\n')
      .find((line) => line.includes('Content-Security-Policy'));
    assert.equal(csp?.includes('Strict-Transport-Security'), false);
  });

  test('HSTS 行短于 Cloudflare 单行 2000 字符上限', () => {
    const line = headersFile()
      .split('\n')
      .find((item) => item.includes('Strict-Transport-Security'));
    assert.equal((line ?? '').length < 2000, true);
  });

  test('CSP 行不含 sha256，长度远小于 2000', () => {
    const line =
      headersFile()
        .split('\n')
        .find((item) => item.includes('Content-Security-Policy')) ?? '';
    assert.equal(line.includes('sha256-'), false);
    assert.equal(line.length < 1000, true);
  });
});

function rule(file: string, path: string): string[] {
  const blocks = file.split('\n\n');
  const block = blocks.find((item) => item.split('\n')[0] === path) ?? '';
  return block
    .split('\n')
    .slice(1)
    .filter((line) => line !== '');
}

describe('纯文本编码', () => {
  for (const path of ['/llms.txt', '/robots.txt']) {
    test(`${path} 规则的 Content-Type 是 text/plain; charset=utf-8`, () => {
      assert.deepEqual(rule(headersFile(), path), [
        '  Content-Type: text/plain; charset=utf-8',
      ]);
    });
  }

  test('/* 规则仍是 no-cache 加全部安全头，不含 Content-Type', () => {
    const expected = [
      '  Cache-Control: no-cache',
      ...Object.entries(securityHeaders()).map(
        ([key, value]) => `  ${key}: ${value}`,
      ),
    ];
    assert.deepEqual(rule(headersFile(), '/*'), expected);
  });
});

describe('带哈希资源缓存规则', () => {
  test('_headers 只有 /*、/llms.txt、/robots.txt 与 /_h/* 四条规则', () => {
    const rules = headersFile()
      .split('\n')
      .filter((line) => line !== '' && !line.startsWith(' '));
    assert.deepEqual(rules, ['/*', '/llms.txt', '/robots.txt', '/_h/*']);
  });

  test('/_h/* 规则先移除 /* 的 Cache-Control，再设一年 immutable', () => {
    assert.deepEqual(rule(headersFile(), '/_h/*'), [
      '  ! Cache-Control',
      '  Cache-Control: public, max-age=31536000, immutable',
    ]);
  });

  test('带内容哈希的文件通过校验，不带哈希的文件抛错', () => {
    assert.doesNotThrow(() =>
      assertHashedAssets(['/_h/root-CYW2pLA0.css', '/_h/inline-Abcd_12-.js']),
    );
    assert.throws(
      () => assertHashedAssets(['/_h/root-CYW2pLA0.css', '/_h/logo.png']),
      /不带内容哈希的文件.*\/_h\/logo\.png/,
    );
  });
});
