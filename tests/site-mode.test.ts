import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import {
  defaultUrlLeakProblems,
  robotsMetaProblems,
  siteUrlProblems,
} from '../scripts/audit/site-mode.ts';
import { INDEX_ROBOTS, NOINDEX_ROBOTS } from '../web/app/lib/meta.ts';
import config from '../web/config.json' with { type: 'json' };

const PREVIEW = 'https://pr-1-huansite-web-v2.songzihuan.workers.dev';

function html(base: string): string {
  return [
    `<link rel="canonical" href="${base}/about"/>`,
    `<meta property="og:url" content="${base}/about"/>`,
    `<meta property="og:image" content="${base}/og/default.png"/>`,
    `<meta name="twitter:image" content="${base}/og/default.png"/>`,
    `<script type="application/ld+json">{"@id":"${base}/#website","sameAs":["https://x.com/a"]}</script>`,
  ].join('');
}

describe('构建模式审计：站点地址', () => {
  test('canonical、og:url、OG 图与 JSON-LD @id 都是预览地址时通过', () => {
    assert.deepEqual(siteUrlProblems('/about', html(PREVIEW), PREVIEW), []);
  });

  test('预览构建里五处仍是默认地址时报 5 条', () => {
    assert.equal(
      siteUrlProblems('/about', html(config.site.url), PREVIEW).length,
      5,
    );
  });

  test('预览构建的文本含默认地址时报 1 条', () => {
    assert.equal(
      defaultUrlLeakProblems(
        'llms.txt',
        `- [关于](${config.site.url}/about)`,
        PREVIEW,
        config.site.url,
      ).length,
      1,
    );
  });

  test('默认地址的子域名（invest.song-zh.com）不算残留', () => {
    assert.deepEqual(
      defaultUrlLeakProblems(
        'llms.txt',
        'https://invest.song-zh.com',
        PREVIEW,
        config.site.url,
      ),
      [],
    );
  });

  test('生产构建（站点地址等于默认地址）不检查残留', () => {
    assert.deepEqual(
      defaultUrlLeakProblems(
        'llms.txt',
        config.site.url,
        config.site.url,
        config.site.url,
      ),
      [],
    );
  });
});

describe('构建模式审计：robots meta', () => {
  test('恰好一个 noindex 且预期是 NOINDEX_ROBOTS 时通过', () => {
    assert.deepEqual(
      robotsMetaProblems(
        '/',
        `<meta name="robots" content="${NOINDEX_ROBOTS}"/>`,
        NOINDEX_ROBOTS,
      ),
      [],
    );
  });

  test('预期 noindex 但页面是 INDEX_ROBOTS 时报 1 条', () => {
    assert.equal(
      robotsMetaProblems(
        '/',
        `<meta name="robots" content="${INDEX_ROBOTS}"/>`,
        NOINDEX_ROBOTS,
      ).length,
      1,
    );
  });

  test('有两个 robots meta 时报 1 条', () => {
    const tag = `<meta name="robots" content="${NOINDEX_ROBOTS}"/>`;
    assert.equal(robotsMetaProblems('/', tag + tag, NOINDEX_ROBOTS).length, 1);
  });
});
