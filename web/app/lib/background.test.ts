import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import profile from '#profile' with { type: 'json' };
import { backgroundProfile, profileFromGenerated } from './background.ts';
import type { Profile } from './profile.ts';

describe('关于页个人介绍', () => {
  test('profile.json 提供所在地广州和 4 段技术经历时间线', () => {
    assert.equal(backgroundProfile.location, '广州');
    assert.equal(backgroundProfile.timeline.length, 4);
    assert.equal(backgroundProfile.timeline[0]?.period, '2016 前期');
  });

  test('profile.json 提供价值观、身份与技术方向', () => {
    assert.equal(backgroundProfile.values.length >= 4, true);
    assert.equal(backgroundProfile.identity.length >= 1, true);
    assert.equal(backgroundProfile.techFocus.length >= 1, true);
  });

  test('关于页精选价值观标题含 先弄懂再评价。', () => {
    assert.equal(
      backgroundProfile.values.some((item) => item.title === '先弄懂再评价。'),
      true,
    );
  });

  test('profile.json 不含对话约束', () => {
    const text = JSON.stringify(profile);
    assert.equal(text.includes('地点只说'), false);
    assert.equal(text.includes('## H.'), false);
  });

  test('自定义 profile 字段能解析出时间线与价值观', () => {
    const parsed = profileFromGenerated({
      person: {
        legalName: '宋子桓',
        nickname: '小桓',
        role: '独立开发者兼开源程序员',
        location: '广州',
      },
      bio: { intro: '在广州。', focus: '写 Go。' },
      timeline: [{ period: '2020–2023', summary: '写编译器。' }],
      values: [{ title: '优雅胜于优化', detail: '先写清楚。' }],
      accounts: {
        email: { value: 'a@example.com', link: 'mailto:a@example.com' },
        github: { value: 'SongZihuan', link: 'https://github.com/SongZihuan' },
        x: { value: '@songzihuan0630', link: 'https://x.com/songzihuan0630' },
      },
    } satisfies Profile);
    assert.equal(parsed.location, '广州');
    assert.deepEqual(parsed.timeline, [
      { period: '2020–2023', detail: '写编译器。' },
    ]);
    assert.deepEqual(parsed.values, [
      { title: '优雅胜于优化。', detail: '先写清楚。' },
    ]);
  });
});
