import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import config from '#config' with { type: 'json' };
import { pageMeta } from './meta.ts';
import { pageByPath } from './pages.ts';

function content(
  tags: ReturnType<typeof pageMeta>,
  property: string,
): string | undefined {
  const tag = tags.find(
    (item) => 'property' in item && item.property === property,
  );
  return tag && 'content' in tag ? tag.content : undefined;
}

describe('页面 meta', () => {
  test('og:title 与页面 title 一致', () => {
    const title = pageByPath('/office')?.title ?? '';
    const tags = pageMeta({ title, description: '办公室', path: '/office' });
    assert.equal(content(tags, 'og:title'), title);
  });

  test('og:site_name 是站名', () => {
    const tags = pageMeta({
      title: '对话 - 站名',
      description: '对话',
      path: '/chat',
    });
    assert.equal(content(tags, 'og:site_name'), config.site.name);
  });

  test('首页 meta 带 JSON-LD', () => {
    const tags = pageMeta({ title: '首页', description: '首页', path: '/' });
    assert.equal(
      tags.some((tag) => 'script:ld+json' in tag),
      true,
    );
  });

  test('其他页面 meta 不重复 JSON-LD', () => {
    const tags = pageMeta({
      title: '项目',
      description: '项目',
      path: '/projects',
    });
    assert.equal(
      tags.some((tag) => 'script:ld+json' in tag),
      false,
    );
  });
});
