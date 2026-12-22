import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import githubGenerated from '#github-stats' with { type: 'json' };
import { parseGithubData } from './github-data.ts';
import { githubStats } from './stats.ts';

describe('统计快照', () => {
  test('githubStats.version 与同步后的 github.json 一致', () => {
    assert.equal(githubStats.version, githubGenerated.version);
  });

  test('githubStats.totalStars 与同步后的 github.json 解析结果一致', () => {
    assert.equal(
      githubStats.totalStars,
      parseGithubData(githubGenerated).totalStars,
    );
  });
});
