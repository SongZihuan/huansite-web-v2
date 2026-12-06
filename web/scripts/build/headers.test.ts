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
});
