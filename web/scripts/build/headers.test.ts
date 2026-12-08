import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { headersFile, securityHeaders } from './headers.ts';

describe('安全头', () => {
  test('CSP 的脚本只允许本站，样式允许内联，图片允许同源、data 与 blob', () => {
    const csp = securityHeaders()['Content-Security-Policy'] ?? '';
    assert.equal(csp.includes("script-src 'self'"), true);
    assert.equal(csp.includes("style-src 'self' 'unsafe-inline'"), true);
    assert.equal(csp.includes("img-src 'self' data: blob:"), true);
    assert.equal(csp.includes("connect-src 'self'"), true);
    assert.equal(csp.includes('wasm-unsafe-eval'), false);
    assert.equal(csp.includes('challenges.cloudflare.com'), false);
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
    const file = headersFile({
      scriptHashes: [`sha256-${'a'.repeat(43)}`],
      assetPaths: ['/assets/app-abcdefgh.js'],
    });
    const assetAt = file.indexOf('\n/assets/');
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
});
