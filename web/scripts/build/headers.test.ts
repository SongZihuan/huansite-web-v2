import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { headersFile, securityHeaders } from './headers.ts';

describe('安全头', () => {
  test('CSP 的脚本只允许本站，样式允许内联', () => {
    const csp = securityHeaders()['Content-Security-Policy'] ?? '';
    assert.equal(csp.includes("script-src 'self'"), true);
    assert.equal(csp.includes("style-src 'self' 'unsafe-inline'"), true);
    assert.equal(csp.includes('challenges.cloudflare.com'), false);
  });

  test('页面的 Cache-Control 是 no-cache', () => {
    assert.equal(headersFile().includes('Cache-Control: no-cache'), true);
  });
});
