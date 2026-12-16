import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { businesses } from '#/lib/businesses.ts';
import { homeBusinesses } from './site-home-data.ts';

describe('首页业务入口数据', () => {
  const homepageBusinesses = homeBusinesses(
    '小桓工具箱',
    '图片压缩、JSON 格式化等在浏览器本地完成的小工具，免登录',
  );

  test('App 官网生成器只在首页链接带 referral UTM', () => {
    const appLaunch = homepageBusinesses.find(
      (item) => item.id === 'app-launch-kit',
    );
    assert.equal(
      appLaunch?.url,
      'https://applaunch.song-zh.com/?utm_source=song-zh&utm_medium=referral',
    );
    assert.equal(appLaunch?.name, 'App 官网生成器');
    assert.equal(appLaunch?.tagline, '上架要的官网，粘贴链接就有');
    assert.equal(
      businesses.find((item) => item.id === 'app-launch-kit')?.url,
      'https://applaunch.song-zh.com',
    );
  });

  test('小桓工具箱位于首页业务列表末尾并带 referral UTM', () => {
    assert.deepEqual(homepageBusinesses.at(-1), {
      id: 'toolbox',
      name: '小桓工具箱',
      tagline: '图片压缩、JSON 格式化等在浏览器本地完成的小工具，免登录',
      url: 'https://tools.song-zh.com/?utm_source=song-zh&utm_medium=referral',
    });
  });
});
