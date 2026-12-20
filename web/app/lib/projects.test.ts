import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import generated from '#projects' with { type: 'json' };
import {
  featuredProjects,
  findProject,
  PROJECTS_SCREEN_ROW_LIMIT,
  projectOwner,
  projectsScreenLabels,
} from './projects.ts';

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

describe('项目电脑屏幕条目', () => {
  test('默认条目等于同步后清单前若干项的项目名', () => {
    assert.deepEqual(
      projectsScreenLabels(),
      generated.projects
        .slice(0, PROJECTS_SCREEN_ROW_LIMIT)
        .map((item) => item.name),
    );
  });

  test('清单为空时返回空数组', () => {
    assert.deepEqual(projectsScreenLabels([]), []);
  });

  test('清单不足上限时返回全部项目名', () => {
    assert.deepEqual(
      projectsScreenLabels(
        [
          { name: '示例笔记仓库', repo: 'sample-notes' },
          { name: '示例命令行', repo: 'sample-cli' },
        ],
        4,
      ),
      ['示例笔记仓库', '示例命令行'],
    );
  });

  test('清单超过上限时只取前若干项', () => {
    assert.deepEqual(
      projectsScreenLabels(
        [
          { name: '甲', repo: 'a' },
          { name: '乙', repo: 'b' },
          { name: '丙', repo: 'c' },
          { name: '丁', repo: 'd' },
          { name: '戊', repo: 'e' },
        ],
        4,
      ),
      ['甲', '乙', '丙', '丁'],
    );
  });

  test('项目名为空时回退到仓库名', () => {
    assert.deepEqual(
      projectsScreenLabels([{ name: '  ', repo: 'sample-notes' }], 4),
      ['sample-notes'],
    );
  });

  test('上限小于等于 0 时返回空数组', () => {
    assert.deepEqual(
      projectsScreenLabels([{ name: '示例笔记仓库', repo: 'sample-notes' }], 0),
      [],
    );
  });
});
