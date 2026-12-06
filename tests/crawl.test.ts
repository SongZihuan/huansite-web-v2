import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, test } from 'node:test';
import { classifyHref, crawlLinks } from '../scripts/audit/crawl.ts';
import { resolveStatic, startStaticServer } from '../scripts/audit/static.ts';

describe('链接分类', () => {
  test('站内绝对路径保持原样，mailto 被跳过', () => {
    assert.deepEqual(classifyHref('/', '/office'), {
      kind: 'internal',
      path: '/office',
    });
    assert.deepEqual(classifyHref('/', 'mailto:songzh0630@gmail.com'), {
      kind: 'skip',
    });
    assert.equal(
      classifyHref('/', 'https://github.com/SongZihuan').kind,
      'external',
    );
  });
});

describe('静态服务与爬取', () => {
  test('未知路径的状态码是 404，站内链接的状态码是 200', async () => {
    const root = mkdtempSync(join(tmpdir(), 'huansite-site-'));
    mkdirSync(join(root, 'office'));
    writeFileSync(
      join(root, 'index.html'),
      '<a href="/office">办公室</a><a href="https://github.com/SongZihuan">GitHub</a>',
    );
    writeFileSync(join(root, 'office', 'index.html'), '<a href="/">首页</a>');
    writeFileSync(join(root, '404.html'), '<h1>页面不存在</h1>');
    const server = await startStaticServer(root);
    try {
      const missing = await fetch(`${server.url}/missing-page`);
      assert.equal(missing.status, 404);
      assert.equal((await missing.text()).includes('页面不存在'), true);
      const crawled = await crawlLinks(server.url);
      assert.equal(crawled.statusByPath.get('/'), 200);
      assert.equal(crawled.statusByPath.get('/office'), 200);
      assert.deepEqual(crawled.broken, []);
      assert.equal(
        crawled.external.includes('https://github.com/SongZihuan'),
        true,
      );
    } finally {
      await server.close();
    }
  });

  test('/office/ 307 到 /office，/office 的状态码是 200', async () => {
    const root = mkdtempSync(join(tmpdir(), 'huansite-slash-'));
    mkdirSync(join(root, 'office'));
    writeFileSync(join(root, 'office', 'index.html'), '<h1>办公室</h1>');
    writeFileSync(join(root, '404.html'), '<h1>页面不存在</h1>');
    const server = await startStaticServer(root);
    try {
      const slash = await fetch(`${server.url}/office/`, {
        redirect: 'manual',
      });
      assert.equal(slash.status, 307);
      assert.equal(slash.headers.get('location'), '/office');
      const page = await fetch(`${server.url}/office`, { redirect: 'manual' });
      assert.equal(page.status, 200);
    } finally {
      await server.close();
    }
  });

  test('.. 不会读出站点目录之外的文件', () => {
    const root = mkdtempSync(join(tmpdir(), 'huansite-root-'));
    writeFileSync(join(root, 'index.html'), 'home');
    assert.equal(resolveStatic(root, '/../package.json').kind, 'missing');
  });
});
