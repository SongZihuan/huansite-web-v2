import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { websiteByDomain } from './website.ts';

describe('站点备案', () => {
  test('song-zh.com 的 copyright.startYear 是 2025', () => {
    assert.equal(websiteByDomain('song-zh.com')?.copyright.startYear, 2025);
  });

  test('song-zh.com 的 icp.number 是 粤ICP备2022108417号', () => {
    assert.equal(
      websiteByDomain('song-zh.com')?.filing.icp.number,
      '粤ICP备2022108417号',
    );
  });
});
