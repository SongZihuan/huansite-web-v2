import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { featuredProjects, findProject, projectOwner } from './projects.ts';

describe('开源项目清单', () => {
  test('owner 是 SongZihuan', () => {
    assert.equal(projectOwner, 'SongZihuan');
  });

  test('web-301 带 featured 布尔值', () => {
    assert.equal(typeof findProject('web-301')?.featured, 'boolean');
  });

  test('featuredProjects 只含 featured 为 true 的项目', () => {
    assert.equal(
      featuredProjects.every((item) => item.featured),
      true,
    );
  });
});
