import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import profile from '#background' with { type: 'json' };
import {
  backgroundProfile,
  type GeneratedProfile,
  profileFromGenerated,
} from './background.ts';

describe('关于页个人介绍', () => {
  test('profile.json 提供所在地广州和 4 段技术经历时间线', () => {
    assert.equal(backgroundProfile.location, '广州');
    assert.equal(backgroundProfile.timeline.length, 4);
    assert.equal(backgroundProfile.timeline[0]?.period, '2016 前期');
  });

  test('profile.json 提供价值观、方法论、身份与技术方向', () => {
    assert.equal(backgroundProfile.values.length >= 5, true);
    assert.equal(backgroundProfile.methodology.length >= 6, true);
    assert.equal(backgroundProfile.identity.length >= 1, true);
    assert.equal(backgroundProfile.techFocus.length >= 1, true);
  });

  test('profile.json 不含 H 段聊天约束', () => {
    const text = JSON.stringify(profile);
    assert.equal(text.includes('地点只说'), false);
    assert.equal(text.includes('## H.'), false);
  });

  test('自定义 profile 字段能解析出时间线与价值观', () => {
    const parsed = profileFromGenerated({
      location: '广州',
      identity: { id: 'A', title: '身份', items: ['在广州。'] },
      experience: {
        id: 'B',
        title: '经历',
        items: ['2020–2023：写编译器。'],
      },
      techFocus: { id: 'C', title: '方向', items: ['写 Go。'] },
      values: {
        id: 'D',
        title: '价值观',
        items: ['优雅胜于优化。先写清楚。'],
      },
      methodology: { id: 'E', title: '方法', items: ['按任务拆模块。'] },
    } satisfies GeneratedProfile);
    assert.equal(parsed.location, '广州');
    assert.deepEqual(parsed.timeline, [
      { period: '2020–2023', detail: '写编译器。' },
    ]);
    assert.deepEqual(parsed.values, [
      { title: '优雅胜于优化。', detail: '先写清楚。' },
    ]);
  });
});
