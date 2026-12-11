import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { siteText } from './site-text.ts';

describe('文章页署名', () => {
  test('articlePublishedPrefix 以空格开头，与署名隔开', () => {
    assert.equal(siteText.articlePublishedPrefix.startsWith(' '), true);
  });
});

describe('隐私政策中的 PostHog 说明', () => {
  test('写明存储地是 PostHog Cloud US', () => {
    assert.equal(
      siteText.privacyPostHogNote.includes('PostHog Cloud US'),
      true,
    );
  });

  test('写明不存 IP，也不推算国家或城市', () => {
    assert.equal(siteText.privacyPostHogNote.includes('不存访客的 IP'), true);
    assert.equal(siteText.privacyPostHogNote.includes('不根据 IP 推算'), true);
  });

  test('写明不收集 AI 问答原文', () => {
    assert.equal(
      siteText.privacyPostHogNote.includes('不收集 AI 问答的原文'),
      true,
    );
  });

  test('访问统计一节提到 PostHog 只用于 /office', () => {
    assert.equal(siteText.privacyAnalyticsBody.includes('PostHog'), true);
    assert.equal(siteText.privacyPostHogNote.includes('/office'), true);
  });
});
