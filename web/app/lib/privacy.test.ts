import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { privacy } from './privacy.ts';

describe('隐私政策中的 PostHog 说明', () => {
  test('写明存储地是 PostHog Cloud US', () => {
    assert.equal(privacy.posthog.note.includes('PostHog Cloud US'), true);
  });

  test('写明不存访客的 IP', () => {
    assert.equal(privacy.posthog.note.includes('不存访客的 IP'), true);
  });

  test('写明不根据 IP 推算国家或城市', () => {
    assert.equal(privacy.posthog.note.includes('不根据 IP 推算'), true);
  });

  test('写明不收集 AI 问答原文', () => {
    assert.equal(privacy.posthog.note.includes('不收集 AI 问答的原文'), true);
  });

  test('访问统计一节提到 PostHog', () => {
    assert.equal(privacy.analytics.body.includes('PostHog'), true);
  });

  test('PostHog 说明写明只用于 /office', () => {
    assert.equal(privacy.posthog.note.includes('/office'), true);
  });
});

describe('隐私政策配置', () => {
  test('全文不写死邮箱地址', () => {
    assert.equal(JSON.stringify(privacy).includes('@'), false);
  });
});
