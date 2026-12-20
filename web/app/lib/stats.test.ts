import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { githubStats, xStats } from './stats.ts';

describe('统计快照', () => {
  test('githubStats.version 是 1', () => {
    assert.equal(githubStats.version, 1);
  });

  test('xStats.handle 是 songzihuan0630', () => {
    assert.equal(xStats.handle, 'songzihuan0630');
  });
});
