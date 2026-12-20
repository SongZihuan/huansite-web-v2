import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { describe, test } from 'node:test';

const root = new URL('../', import.meta.url);
const pkg = JSON.parse(readFileSync(new URL('package.json', root), 'utf8')) as {
  scripts: Record<string, string>;
};

describe('构建前抓取数据', () => {
  test('build 的 build:* 里 build:data 排在 build:web 之前', () => {
    const order = Object.keys(pkg.scripts).filter((name) =>
      name.startsWith('build:'),
    );
    assert.equal(
      order.indexOf('build:data') < order.indexOf('build:web'),
      true,
    );
  });

  test('build:data 运行数据脚本', () => {
    assert.equal(pkg.scripts['build:data'], 'pnpm run data');
  });

  test('生成物目录 web/data/generated/ 被 git 忽略', () => {
    const ignore = readFileSync(new URL('.gitignore', root), 'utf8');
    assert.equal(ignore.split('\n').includes('/web/data/generated/'), true);
  });

  test('内容生成物目录 content-generated/ 被 git 忽略', () => {
    const ignore = readFileSync(new URL('.gitignore', root), 'utf8');
    assert.equal(ignore.split('\n').includes('/content-generated/'), true);
  });

  test('仓库里没有 web/data/github-snapshot.json', () => {
    assert.equal(
      existsSync(new URL('web/data/github-snapshot.json', root)),
      false,
    );
  });
});
