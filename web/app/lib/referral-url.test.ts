import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { businessCatalog } from './business.ts';
import {
  footerLinkUrl,
  homeBusinessUrl,
  withReferralParams,
} from './referral-url.ts';

const REFERRAL_IDS = new Set(['app-launch-kit', 'toolbox']);

function referralBusinesses() {
  return businessCatalog.filter((item) => REFERRAL_IDS.has(item.id));
}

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

describe('页脚外链导流地址', () => {
  test('业务清单中的导流产品规范地址补上 referral 参数', () => {
    assert.equal(
      referralBusinesses().every(
        (item) => footerLinkUrl(item.url) === withReferralParams(item.url),
      ),
      true,
    );
  });

  test('tools.song-zh.com 仅在清单含该导流域名时补上 referral 参数', () => {
    const matched = referralBusinesses().some((item) => {
      try {
        return new URL(item.url).hostname === 'tools.song-zh.com';
      } catch {
        return false;
      }
    });
    assert.equal(
      footerLinkUrl('https://tools.song-zh.com'),
      matched
        ? 'https://tools.song-zh.com/?utm_source=song-zh&utm_medium=referral'
        : 'https://tools.song-zh.com',
    );
  });

  test('mailto 地址原样返回', () => {
    assert.equal(
      footerLinkUrl('mailto:author@example.com'),
      'mailto:author@example.com',
    );
  });

  test('站内相对路径原样返回', () => {
    assert.equal(footerLinkUrl('/about'), '/about');
  });

  test('非导流 https 外链保持规范地址', () => {
    assert.equal(
      footerLinkUrl('https://github.com/example-author'),
      'https://github.com/example-author',
    );
  });

  test('清单中的非导流业务规范地址保持原样', () => {
    const item = businessCatalog.find((entry) => !REFERRAL_IDS.has(entry.id));
    assert.ok(item);
    assert.equal(footerLinkUrl(item.url), item.url);
  });

  test('已有 utm_source 时不覆盖原值', () => {
    const matched = referralBusinesses().some((item) => {
      try {
        return new URL(item.url).hostname === 'tools.song-zh.com';
      } catch {
        return false;
      }
    });
    const input = 'https://tools.song-zh.com/?utm_source=existing';
    assert.equal(
      footerLinkUrl(input),
      matched
        ? 'https://tools.song-zh.com/?utm_source=existing&utm_medium=referral'
        : input,
    );
  });
});
