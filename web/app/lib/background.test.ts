import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { backgroundProfile, parseBackground } from './background.ts';

describe('背景资料解析', () => {
  test('从 background.json 提取所在地广州和 4 段技术经历时间线', () => {
    assert.equal(backgroundProfile.location, '广州');
    assert.equal(backgroundProfile.timeline.length, 4);
    assert.equal(backgroundProfile.timeline[0]?.period, '2016 前后');
  });

  test('从 background.json 提取价值观与方法论', () => {
    assert.equal(backgroundProfile.values.length >= 5, true);
    assert.equal(backgroundProfile.methodology.length >= 6, true);
  });

  test('自定义 Markdown 文本能解析出时间线与价值观', () => {
    const parsed = parseBackground(
      [
        '## A. 身份',
        '- 在广州。',
        '## B. 编程经历',
        '- 2020–2023：写编译器。',
        '## D. 价值观',
        '- 优雅胜于优化。先写清楚。',
      ].join('\n'),
    );
    assert.equal(parsed.location, '广州');
    assert.deepEqual(parsed.timeline, [
      { period: '2020–2023', detail: '写编译器。' },
    ]);
    assert.deepEqual(parsed.values, [
      { title: '优雅胜于优化。', detail: '先写清楚。' },
    ]);
  });
});
