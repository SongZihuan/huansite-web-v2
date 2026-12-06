import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import routes from './routes.ts';

describe('路由', () => {
  test('包含首页、办公室、对话、项目、长文和 404', () => {
    const files = JSON.stringify(routes);
    for (const file of [
      'routes/home.tsx',
      'routes/office.tsx',
      'routes/chat.tsx',
      'routes/projects.tsx',
      'routes/writing.tsx',
      'routes/not-found.tsx',
    ]) {
      assert.equal(files.includes(file), true, file);
    }
    assert.equal(files.includes('writing/:slug'), true);
  });
});
