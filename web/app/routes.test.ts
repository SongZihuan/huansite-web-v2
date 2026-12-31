import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import routes from './routes.ts';

type Entry = { file: string; path?: string; children?: Entry[] };

const entries = routes as unknown as Entry[];
const site = entries.find((entry) => entry.file === 'routes/site.tsx');
const story = entries.find((entry) => entry.file === 'routes/story.tsx');

describe('路由', () => {
  test('首页、关于、业务、项目、文章列表、文章和隐私政策都在官网 site 布局路由之下', () => {
    const files = (site?.children ?? []).map((entry) => entry.file);
    for (const file of [
      'routes/site-about.tsx',
      'routes/site-businesses.tsx',
      'routes/site-home.tsx',
      'routes/site-privacy.tsx',
      'routes/site-projects.tsx',
      'routes/site-writing-post.tsx',
      'routes/site-writing.tsx',
    ]) {
      assert.equal(files.includes(file), true, file);
    }
  });

  test('3D 体验全部挂在 /office 与 /en/office 前缀并共用 story 布局路由', () => {
    const paths = (story?.children ?? []).map((entry) => entry.path);
    assert.deepEqual(paths.sort(), [
      'en/office',
      'en/office/chat',
      'en/office/floor',
      'en/office/projects',
      'en/office/writing/:slug',
      'office',
      'office/chat',
      'office/floor',
      'office/projects',
      'office/writing/:slug',
    ]);
  });

  test('英文官网路径挂在同一 site 布局下', () => {
    const paths = (site?.children ?? []).map((entry) => entry.path);
    assert.equal(paths.includes('en'), true);
    assert.equal(paths.includes('en/about'), true);
    assert.equal(paths.includes('en/writing/:slug'), true);
    assert.equal(paths.includes('en/businesses'), true);
    assert.equal(paths.includes('en/projects'), true);
    assert.equal(paths.includes('en/privacy'), true);
  });

  test('官网文章路径是 writing 和 writing/:slug', () => {
    const paths = (site?.children ?? []).map((entry) => entry.path);
    assert.equal(paths.includes('writing'), true);
    assert.equal(paths.includes('writing/:slug'), true);
  });

  test('未知路径的 404 页不在 site 或 story 布局之下', () => {
    const notFound = entries.find(
      (entry) => entry.file === 'routes/not-found.tsx',
    );
    assert.equal(notFound?.path, '*');
  });
});
