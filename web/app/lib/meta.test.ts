import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import config from '#config' with { type: 'json' };
import { OG_IMAGE_HEIGHT, OG_IMAGE_WIDTH, pageMeta } from './meta.ts';
import { pageByPath, postOgImagePath } from './pages.ts';
import { posts } from './posts.ts';
import { articleStructuredData } from './structured-data.ts';

function propContent(
  tags: ReturnType<typeof pageMeta>,
  property: string,
): string | undefined {
  const tag = tags.find(
    (item) => 'property' in item && item.property === property,
  );
  return tag && 'content' in tag ? tag.content : undefined;
}

function nameContent(
  tags: ReturnType<typeof pageMeta>,
  name: string,
): string | undefined {
  const tag = tags.find((item) => 'name' in item && item.name === name);
  return tag && 'content' in tag ? tag.content : undefined;
}

function canonicalHref(tags: ReturnType<typeof pageMeta>): string | undefined {
  const tag = tags.find(
    (item) => 'tagName' in item && item.rel === 'canonical',
  );
  return tag && 'href' in tag ? tag.href : undefined;
}

describe('页面 meta', () => {
  test('输出完整 OG 和 Twitter Card 元数据', () => {
    const page = pageByPath('/about');
    const tags = pageMeta({
      title: page?.title ?? '',
      description: page?.description ?? '',
      path: '/about',
    });
    assert.equal(propContent(tags, 'og:title'), page?.title);
    assert.equal(propContent(tags, 'og:description'), page?.description);
    assert.equal(propContent(tags, 'og:url'), 'https://song-zh.com/about');
    assert.equal(propContent(tags, 'og:type'), 'website');
    assert.equal(
      propContent(tags, 'og:image'),
      'https://song-zh.com/og/default.png',
    );
    assert.equal(propContent(tags, 'og:image:width'), OG_IMAGE_WIDTH);
    assert.equal(propContent(tags, 'og:image:height'), OG_IMAGE_HEIGHT);
    assert.equal(propContent(tags, 'og:site_name'), config.site.name);
    assert.equal(propContent(tags, 'og:locale'), 'zh_CN');
    assert.equal(nameContent(tags, 'twitter:card'), 'summary_large_image');
    assert.equal(nameContent(tags, 'twitter:title'), page?.title);
    assert.equal(nameContent(tags, 'twitter:description'), page?.description);
    assert.equal(
      nameContent(tags, 'twitter:image'),
      'https://song-zh.com/og/default.png',
    );
  });

  test('canonicalPath 覆盖 canonical 与 og:url（用于 3D 重复页）', () => {
    const tags = pageMeta({
      title: '项目电脑 - 代码小桓',
      description: '项目电脑',
      path: '/office/projects',
      canonicalPath: '/projects',
    });
    assert.equal(canonicalHref(tags), 'https://song-zh.com/projects');
    assert.equal(propContent(tags, 'og:url'), 'https://song-zh.com/projects');
  });

  test('长文页使用 og:type=article、专属 OG 图和 Article JSON-LD', () => {
    const post = posts[0];
    assert.ok(post);
    const tags = pageMeta({
      title: `${post.title} - ${config.site.name}`,
      description: post.description,
      path: `/writing/${post.slug}`,
      type: 'article',
      image: postOgImagePath(post),
      structuredData: articleStructuredData(post),
    });
    assert.equal(propContent(tags, 'og:type'), 'article');
    assert.equal(
      propContent(tags, 'og:image'),
      `https://song-zh.com/og/writing-${post.slug}.png`,
    );
    assert.equal(
      tags.some((tag) => 'script:ld+json' in tag),
      true,
    );
  });

  test('首页 meta 默认带站点 JSON-LD', () => {
    const tags = pageMeta({ title: '首页', description: '首页', path: '/' });
    assert.equal(
      tags.some((tag) => 'script:ld+json' in tag),
      true,
    );
  });

  test('noindex 页带 robots=noindex', () => {
    const tags = pageMeta({
      title: '404',
      description: '找不到页面',
      path: '/404',
      index: false,
    });
    assert.equal(nameContent(tags, 'robots'), 'noindex');
  });
});
