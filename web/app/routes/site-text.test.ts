import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { siteIdentity } from '#/lib/site-identity.ts';
import { siteText } from './site-text.ts';

describe('文章页署名', () => {
  test('articlePublishedPrefix 以空格开头，与署名隔开', () => {
    assert.equal(siteText.articlePublishedPrefix.startsWith(' '), true);
  });
});

describe('关于页负责人标题', () => {
  test('aboutWhoHeading 与 siteIdentity.legalName 一致', () => {
    assert.equal(siteText.aboutWhoHeading, siteIdentity.legalName);
  });
});
