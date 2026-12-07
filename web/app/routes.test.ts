import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import routes from './routes.ts';

type Entry = { file: string; path?: string; children?: Entry[] };

const entries = routes as unknown as Entry[];
const story = entries.find((entry) => entry.file === 'routes/story.tsx');

describe('路由', () => {
  test('首页、办公室、对话、项目和长文都在 story 布局路由之下', () => {
    const files = (story?.children ?? []).map((entry) => entry.file);
    assert.deepEqual(files.sort(), [
      'routes/chat.tsx',
      'routes/home.tsx',
      'routes/office.tsx',
      'routes/projects.tsx',
      'routes/writing.tsx',
    ]);
  });

  test('长文路径是 writing/:slug', () => {
    const paths = (story?.children ?? []).map((entry) => entry.path);
    assert.equal(paths.includes('writing/:slug'), true);
  });

  test('未知路径的 404 页不在 story 布局之下', () => {
    const notFound = entries.find(
      (entry) => entry.file === 'routes/not-found.tsx',
    );
    assert.equal(notFound?.path, '*');
  });
});
