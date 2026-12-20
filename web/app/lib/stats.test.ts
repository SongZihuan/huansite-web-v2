import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import githubGenerated from '#github-stats' with { type: 'json' };
import xGenerated from '#x-stats' with { type: 'json' };
import { githubStats, xStats } from './stats.ts';

describe('统计快照', () => {
  test('githubStats.version 与同步后的 github.json 一致', () => {
    assert.equal(githubStats.version, githubGenerated.version);
  });

  test('xStats.handle 与同步后的 x.json 一致', () => {
    assert.equal(xStats.handle, xGenerated.handle);
  });
});
