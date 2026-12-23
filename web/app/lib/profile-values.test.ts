import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { displayValueTitle, shouldShowValueDetail } from './profile-values.ts';

describe('关于页价值观展示', () => {
  test('标题末尾没有句号时补上句号', () => {
    assert.equal(displayValueTitle('优雅胜于优化'), '优雅胜于优化。');
  });

  test('英文标题不补中文句号', () => {
    assert.equal(
      displayValueTitle('Elegance over optimization', 'en'),
      'Elegance over optimization',
    );
  });

  test('detail 与 title 相同时不重复展示', () => {
    assert.equal(
      shouldShowValueDetail('内容开放共享', '内容开放共享。'),
      false,
    );
  });

  test('detail 为空时不展示', () => {
    assert.equal(shouldShowValueDetail('优雅胜于优化', '  '), false);
  });

  test('detail 与 title 不同时展示', () => {
    assert.equal(
      shouldShowValueDetail('优雅胜于优化', '先把结构和逻辑表达清楚。'),
      true,
    );
  });
});
