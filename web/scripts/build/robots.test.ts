import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { robotsTxt } from './robots.ts';

describe('robots.txt', () => {
  test('默认模式允许抓取并指向 https://song-zh.com/sitemap.xml，与原静态文件逐字节一致', () => {
    assert.equal(
      robotsTxt('https://song-zh.com', false),
      'User-agent: *\nAllow: /\n\nSitemap: https://song-zh.com/sitemap.xml\n',
    );
  });

  test('默认模式的 Sitemap 行用传入的站点地址', () => {
    assert.equal(
      robotsTxt('https://example.test', false).includes(
        'Sitemap: https://example.test/sitemap.xml\n',
      ),
      true,
    );
  });

  test('禁止收录模式是 User-agent: * 加 Disallow: /，不含 Sitemap', () => {
    assert.equal(
      robotsTxt('https://example.test', true),
      'User-agent: *\nDisallow: /\n',
    );
  });
});
