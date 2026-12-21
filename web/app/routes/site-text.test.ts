import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { siteText } from './site-text.ts';

describe('文章页署名', () => {
  test('articlePublishedPrefix 以空格开头，与署名隔开', () => {
    assert.equal(siteText.articlePublishedPrefix.startsWith(' '), true);
  });
});
