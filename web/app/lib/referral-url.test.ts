import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { homeBusinessUrl, withReferralParams } from './referral-url.ts';

describe('首页业务导流地址', () => {
  test('App 官网生成器补上 referral 参数', () => {
    assert.equal(
      homeBusinessUrl('app-launch-kit', 'https://applaunch.song-zh.com'),
      'https://applaunch.song-zh.com/?utm_source=song-zh&utm_medium=referral',
    );
  });

  test('小桓工具箱补上 referral 参数', () => {
    assert.equal(
      homeBusinessUrl('toolbox', 'https://tools.song-zh.com'),
      'https://tools.song-zh.com/?utm_source=song-zh&utm_medium=referral',
    );
  });

  test('其他业务保持规范地址', () => {
    assert.equal(
      homeBusinessUrl('invest-path-sim', 'https://invest.song-zh.com'),
      'https://invest.song-zh.com',
    );
  });

  test('已有 utm_source 时不覆盖原值', () => {
    assert.equal(
      withReferralParams(
        'https://applaunch.song-zh.com/?utm_source=existing&utm_medium=referral',
      ),
      'https://applaunch.song-zh.com/?utm_source=existing&utm_medium=referral',
    );
  });
});
