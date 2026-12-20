import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import profile from '#profile' with { type: 'json' };
import { backgroundProfile, profileFromGenerated } from './background.ts';
import type { Profile } from './profile.ts';

describe('关于页个人介绍', () => {
  test('profile.json 提供所在地与至少 1 段时间线', () => {
    assert.equal(backgroundProfile.location, profile.person.location);
    assert.equal(backgroundProfile.timeline.length >= 1, true);
    assert.equal(
      backgroundProfile.timeline[0]?.period,
      profile.timeline[0]?.period,
    );
  });

  test('profile.json 提供价值观、身份与技术方向', () => {
    assert.equal(backgroundProfile.values.length, profile.values.length);
    assert.equal(backgroundProfile.identity.length >= 1, true);
    assert.equal(backgroundProfile.techFocus.length >= 1, true);
  });

  test('关于页价值观标题来自 profile.json', () => {
    const title = profile.values[0]?.title ?? '';
    const expected = title.endsWith('。') ? title : `${title}。`;
    assert.equal(
      backgroundProfile.values.some((item) => item.title === expected),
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
        legalName: '示例作者',
        nickname: '小样',
        role: '示例开发者',
        location: '示例城',
      },
      bio: { intro: '在示例城。', focus: '写示例程序。' },
      timeline: [{ period: '2020–2022', summary: '写示例项目。' }],
      values: [{ title: '先写清楚', detail: '先把步骤写明白。' }],
      accounts: {
        email: {
          value: 'author@example.com',
          link: 'mailto:author@example.com',
        },
        github: {
          value: 'example-author',
          link: 'https://github.com/example-author',
        },
        x: { value: '@example_author', link: 'https://x.com/example_author' },
      },
    } satisfies Profile);
    assert.equal(parsed.location, '示例城');
    assert.deepEqual(parsed.timeline, [
      { period: '2020–2022', detail: '写示例项目。' },
    ]);
    assert.deepEqual(parsed.values, [
      { title: '先写清楚。', detail: '先把步骤写明白。' },
    ]);
  });
});
