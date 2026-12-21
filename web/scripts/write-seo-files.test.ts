import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, test } from 'node:test';
import { fileURLToPath } from 'node:url';

const repoRoot = fileURLToPath(new URL('../..', import.meta.url));
const webRoot = join(repoRoot, 'web');
const register = fileURLToPath(
  import.meta.resolve('@huansite/content/register'),
);
const writer = join(webRoot, 'scripts/write-seo-files.ts');

function readGenerated<T>(name: string): T {
  return JSON.parse(
    readFileSync(join(repoRoot, 'content-generated', name), 'utf8'),
  ) as T;
}

function writeSeo(dir: string) {
  return spawnSync(process.execPath, ['--import', register, writer, dir], {
    cwd: webRoot,
    encoding: 'utf8',
  });
}

describe('构建写入 sitemap 与 llms.txt', () => {
  test('sitemap.xml 包含同步后的每篇文章路径', () => {
    const dir = mkdtempSync(join(tmpdir(), 'huansite-seo-'));
    try {
      const result = writeSeo(dir);
      assert.equal(result.status, 0, result.stderr);
      const sitemap = readFileSync(join(dir, 'sitemap.xml'), 'utf8');
      const posts = readGenerated<{ posts: { slug: string }[] }>('posts.json');
      assert.equal(posts.posts.length >= 1, true);
      for (const post of posts.posts) {
        assert.equal(
          sitemap.includes(`/writing/${post.slug}</loc>`),
          true,
          post.slug,
        );
      }
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  test('llms.txt 包含同步后的每篇文章路径', () => {
    const dir = mkdtempSync(join(tmpdir(), 'huansite-seo-'));
    try {
      const result = writeSeo(dir);
      assert.equal(result.status, 0, result.stderr);
      const llms = readFileSync(join(dir, 'llms.txt'), 'utf8');
      const posts = readGenerated<{ posts: { slug: string }[] }>('posts.json');
      assert.equal(posts.posts.length >= 1, true);
      for (const post of posts.posts) {
        assert.equal(llms.includes(`/writing/${post.slug}`), true, post.slug);
      }
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  test('llms.txt 开头引用段以同步后的法定名起句', () => {
    const dir = mkdtempSync(join(tmpdir(), 'huansite-seo-'));
    try {
      const result = writeSeo(dir);
      assert.equal(result.status, 0, result.stderr);
      const llms = readFileSync(join(dir, 'llms.txt'), 'utf8');
      const profile = readGenerated<{
        person: { legalName: string };
      }>('profile.json');
      const summary = llms.split('\n').find((line) => line.startsWith('> '));
      assert.equal(summary?.startsWith(`> ${profile.person.legalName}`), true);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  test('llms.txt 包含同步后的每项已上线产品名称', () => {
    const dir = mkdtempSync(join(tmpdir(), 'huansite-seo-'));
    try {
      const result = writeSeo(dir);
      assert.equal(result.status, 0, result.stderr);
      const llms = readFileSync(join(dir, 'llms.txt'), 'utf8');
      const business = readGenerated<{
        businesses: { name: string; url: string }[];
      }>('business.json');
      assert.equal(business.businesses.length >= 1, true);
      for (const item of business.businesses) {
        assert.equal(
          llms.includes(`- [${item.name}](${item.url}):`),
          true,
          item.name,
        );
      }
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
