import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { businessVisibleCopy } from './business-copy.ts';

describe('业务可见文案', () => {
  test('description 与 tagline 相同时只返回 tagline', () => {
    assert.deepEqual(
      businessVisibleCopy(
        '在浏览器里试用示例小工具',
        '在浏览器里试用示例小工具',
      ),
      { lead: '在浏览器里试用示例小工具' },
    );
  });

  test('description 与 tagline 不同时同时返回简介', () => {
    assert.deepEqual(businessVisibleCopy('短句', '更长的说明'), {
      lead: '短句',
      detail: '更长的说明',
    });
  });

  test('description 为空时只返回 tagline', () => {
    assert.deepEqual(businessVisibleCopy('短句', '  '), { lead: '短句' });
  });
});
