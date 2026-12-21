import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { before, describe, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import config from '@huansite/config' with { type: 'json' };
import { NOINDEX_ROBOTS } from './meta.ts';
import { parseSiteNoindex, parseSiteUrl } from './site-url.ts';

const FALLBACK = 'https://song-zh.com';

describe('SITE_URL 解析', () => {
  test('没传时用 config/config.json 的 site.url', () => {
    assert.equal(parseSiteUrl(undefined, config.site.url), config.site.url);
  });

  test('空串视为没传，用默认地址', () => {
    assert.equal(parseSiteUrl('', FALLBACK), FALLBACK);
  });

  test('去掉末尾斜杠', () => {
    assert.equal(
      parseSiteUrl('https://example.test/', FALLBACK),
      'https://example.test',
    );
  });

  test('接受带端口的 http 地址', () => {
    assert.equal(
      parseSiteUrl('http://127.0.0.1:8787', FALLBACK),
      'http://127.0.0.1:8787',
    );
  });

  test('ftp:// 地址抛出中文错误', () => {
    assert.throws(
      () => parseSiteUrl('ftp://x', FALLBACK),
      /只能用 http:\/\/ 或 https:\/\//,
    );
  });

  test('带路径的地址抛出中文错误', () => {
    assert.throws(
      () => parseSiteUrl('https://example.test/blog', FALLBACK),
      /只能是站点根地址/,
    );
  });

  test('带查询的地址抛出中文错误', () => {
    assert.throws(
      () => parseSiteUrl('https://example.test?a=1', FALLBACK),
      /只能是站点根地址/,
    );
  });

  test('不是地址的字符串抛出中文错误', () => {
    assert.throws(() => parseSiteUrl('example.test', FALLBACK), /不是合法地址/);
  });
});

describe('SITE_NOINDEX 解析', () => {
  for (const value of ['1', 'true', 'TRUE', ' True ']) {
    test(`「${value}」为 true`, () => {
      assert.equal(parseSiteNoindex(value), true);
    });
  }

  for (const value of ['0', '', 'false', 'yes', undefined]) {
    test(`「${String(value)}」为 false`, () => {
      assert.equal(parseSiteNoindex(value), false);
    });
  }
});

/** 在子进程里按给定环境变量导入模块，读出 sitemap、llms.txt、首页 robots 与 canonical。 */
function runWithEnv(env: Record<string, string>) {
  const script = `
    const { sitemapXml, canonical } = await import('#/lib/pages.ts');
    const { llmsTxt } = await import('#/lib/llms.ts');
    const { staticPageMeta } = await import('#/lib/meta.ts');
    const robots = staticPageMeta('/').filter((tag) => tag.name === 'robots');
    console.log(JSON.stringify({
      sitemap: sitemapXml(),
      llms: llmsTxt(),
      robots: robots.map((tag) => tag.content),
      home: canonical('/'),
    }));
  `;
  return spawnSync(
    process.execPath,
    ['--input-type=module', '--eval', script],
    {
      cwd: fileURLToPath(new URL('../../', import.meta.url)),
      env: { ...process.env, SITE_URL: '', SITE_NOINDEX: '', ...env },
      encoding: 'utf8',
    },
  );
}

describe('构建环境变量 SITE_URL=https://example.test、SITE_NOINDEX=1', () => {
  let output: {
    sitemap: string;
    llms: string;
    robots: string[];
    home: string;
  };

  before(() => {
    const result = runWithEnv({
      SITE_URL: 'https://example.test/',
      SITE_NOINDEX: '1',
    });
    assert.equal(result.status, 0, result.stderr);
    output = JSON.parse(result.stdout);
  });

  test('首页规范地址是 https://example.test/', () => {
    assert.equal(output.home, 'https://example.test/');
  });

  test('sitemap 的 loc 都以 https://example.test 开头', () => {
    const locs = [...output.sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(
      (match) => match[1] ?? '',
    );
    assert.equal(locs.length > 0, true);
    assert.deepEqual(
      locs.filter((loc) => !loc.startsWith('https://example.test/')),
      [],
    );
  });

  test('sitemap 不含 https://song-zh.com', () => {
    assert.equal(output.sitemap.includes(config.site.url), false);
  });

  test('llms.txt 含 https://example.test/about', () => {
    assert.equal(output.llms.includes('https://example.test/about'), true);
  });

  test('llms.txt 不含 https://song-zh.com', () => {
    assert.equal(output.llms.includes(config.site.url), false);
  });

  test('可收录的首页只有一个 robots，值是 NOINDEX_ROBOTS', () => {
    assert.deepEqual(output.robots, [NOINDEX_ROBOTS]);
  });
});

describe('构建环境变量 SITE_URL 不合法', () => {
  test('SITE_URL=ftp://x 时导入失败，报错写明 SITE_URL', () => {
    const result = runWithEnv({ SITE_URL: 'ftp://x' });
    assert.notEqual(result.status, 0);
    assert.equal(result.stderr.includes('SITE_URL「ftp://x」'), true);
  });
});
