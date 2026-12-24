import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { privacy, privacyFor } from './privacy.ts';

const HAN = /\p{Script=Han}/u;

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

  test('PostHog 说明写明覆盖全站匿名访问与关键链接点击，不再写只用于 /office', () => {
    assert.equal(privacy.posthog.note.includes('全站匿名访问'), true);
    assert.equal(privacy.posthog.note.includes('关键链接点击'), true);
    assert.equal(privacy.posthog.note.includes('不收集个人身份信息'), true);
    assert.equal(privacy.posthog.note.includes('session recording'), true);
    assert.equal(privacy.posthog.note.includes('热图'), true);
    assert.equal(privacy.posthog.note.includes('只用于 /office'), false);
  });
});

describe('隐私政策配置', () => {
  test('全文不写死邮箱地址', () => {
    assert.equal(JSON.stringify(privacy).includes('@'), false);
  });
});

describe('privacyFor', () => {
  test('zh 时返回中文隐私政策全文', () => {
    assert.equal(privacyFor('zh'), privacy);
  });

  test('en 时访问统计标题是 Analytics', () => {
    assert.equal(privacyFor('en').analytics.heading, 'Analytics');
  });

  test('en 时 GA4 收集什么的标题是 What GA4 collects', () => {
    assert.equal(privacyFor('en').collect.heading, 'What GA4 collects');
  });

  test('en 时 PostHog 收集什么的标题是 What PostHog collects', () => {
    assert.equal(privacyFor('en').posthog.heading, 'What PostHog collects');
  });

  test('en 时用途标题是 Purpose', () => {
    assert.equal(privacyFor('en').purpose.heading, 'Purpose');
  });

  test('en 时如何退出标题是 How to opt out', () => {
    assert.equal(privacyFor('en').optOut.heading, 'How to opt out');
  });

  test('en 时联系标题是 Contact', () => {
    assert.equal(privacyFor('en').contact.heading, 'Contact');
  });

  test('en 时全文不含汉字', () => {
    assert.equal(HAN.test(JSON.stringify(privacyFor('en'))), false);
  });

  test('en 时全文不写死邮箱地址', () => {
    assert.equal(JSON.stringify(privacyFor('en')).includes('@'), false);
  });

  test('en 时更新日期与中文政策相同', () => {
    assert.equal(privacyFor('en').updatedAt, privacy.updatedAt);
  });

  test('en 时 GA4 停用插件地址与中文政策相同', () => {
    assert.equal(privacyFor('en').optOut.pluginUrl, privacy.optOut.pluginUrl);
  });

  test('en 时 GA4 收集条目数量与中文政策相同', () => {
    assert.equal(
      privacyFor('en').collect.items.length,
      privacy.collect.items.length,
    );
  });

  test('en 时 PostHog 收集条目数量与中文政策相同', () => {
    assert.equal(
      privacyFor('en').posthog.items.length,
      privacy.posthog.items.length,
    );
  });

  test('en 时访问统计说明提到 Cloudflare Web Analytics', () => {
    assert.equal(
      privacyFor('en').analytics.body.includes('Cloudflare Web Analytics'),
      true,
    );
  });

  test('en 时访问统计说明提到 Google Analytics 4', () => {
    assert.equal(
      privacyFor('en').analytics.body.includes('Google Analytics 4'),
      true,
    );
  });

  test('en 时访问统计说明提到 PostHog', () => {
    assert.equal(privacyFor('en').analytics.body.includes('PostHog'), true);
  });

  test('en 时 PostHog 说明写明存储地是 PostHog Cloud US', () => {
    assert.equal(
      privacyFor('en').posthog.note.includes('PostHog Cloud US'),
      true,
    );
  });

  test('en 时 PostHog 说明写明不存访客 IP', () => {
    assert.equal(
      privacyFor('en').posthog.note.includes('IP addresses are not stored'),
      true,
    );
  });

  test('en 时 PostHog 说明写明覆盖全站匿名访问与关键链接点击，不再写 only on /office', () => {
    const note = privacyFor('en').posthog.note;
    assert.equal(note.includes('anonymous sitewide visits'), true);
    assert.equal(note.includes('key link click'), true);
    assert.equal(note.includes('No personally identifiable information'), true);
    assert.equal(note.includes('Session recording'), true);
    assert.equal(note.includes('heatmaps'), true);
    assert.equal(note.includes('only on /office'), false);
  });

  test('en 时 PostHog 说明写明不收集 AI 问答原文', () => {
    assert.equal(
      privacyFor('en').posthog.note.includes(
        'original AI chat text and any input content are not collected',
      ),
      true,
    );
  });
});
