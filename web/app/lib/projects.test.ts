import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import generated from '#projects' with { type: 'json' };
import { featuredProjects, findProject, projectOwner } from './projects.ts';

describe('开源项目清单', () => {
  test('owner 与同步后的 projects.json 一致', () => {
    assert.equal(projectOwner, generated.owner);
  });

  test('第一项项目带 featured 布尔值', () => {
    const repo = generated.projects[0]?.repo;
    assert.ok(repo);
    assert.equal(typeof findProject(repo)?.featured, 'boolean');
  });

  test('featuredProjects 只含 featured 为 true 的项目', () => {
    assert.equal(
      featuredProjects.every((item) => item.featured),
      true,
    );
  });
});
