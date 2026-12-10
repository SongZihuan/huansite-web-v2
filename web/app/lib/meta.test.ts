import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import config from '#config' with { type: 'json' };
import {
  articleTimes,
  INDEX_ROBOTS,
  NOINDEX_ROBOTS,
  OG_IMAGE_HEIGHT,
  OG_IMAGE_WIDTH,
  pageMeta,
  staticPageMeta,
} from './meta.ts';
import { pageByPath, postOgImagePath } from './pages.ts';
import { findPost, posts } from './posts.ts';
import { requireStaticPage } from './site-meta.ts';
import { articleStructuredData } from './structured-data.ts';

type Tags = ReturnType<typeof pageMeta>;

function propContent(tags: Tags, property: string): string | undefined {
  const tag = tags.find(
    (item) => 'property' in item && item.property === property,
  );
  return tag && 'content' in tag ? tag.content : undefined;
}

function nameContents(tags: Tags, name: string): string[] {
  return tags
    .filter((item) => 'name' in item && item.name === name)
    .map((item) => ('content' in item ? item.content : ''));
}

function nameContent(tags: Tags, name: string): string | undefined {
  return nameContents(tags, name)[0];
}

function canonicalHref(tags: Tags): string | undefined {
  const tag = tags.find(
    (item) => 'tagName' in item && item.rel === 'canonical',
  );
  return tag && 'href' in tag ? tag.href : undefined;
}

function jsonLdCount(tags: Tags): number {
  return tags.filter((tag) => 'script:ld+json' in tag).length;
}

const programmingLanguages = findPost('programming-languages');
assert.ok(programmingLanguages);
const articleTags = pageMeta({
  title: '文章',
  description: programmingLanguages.metaDescription,
  shortDescription: programmingLanguages.shortDescription,
  path: `/writing/${programmingLanguages.slug}`,
  type: 'article',
  image: postOgImagePath(programmingLanguages),
  article: articleTimes(programmingLanguages),
  structuredData: articleStructuredData(programmingLanguages),
});

describe('页面 meta', () => {
  test('输出完整 OG 和 Twitter Card 元数据', () => {
    const page = pageByPath('/about');
    const tags = staticPageMeta('/about');
    assert.equal(propContent(tags, 'og:title'), page?.title);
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
    assert.equal(
      nameContent(tags, 'twitter:image'),
      'https://song-zh.com/og/default.png',
    );
  });

  test('meta description 是静态页的长描述', () => {
    const tags = staticPageMeta('/about');
    assert.equal(
      nameContent(tags, 'description'),
      requireStaticPage('/about').description,
    );
  });

  test('og:description 是静态页的短描述', () => {
    const tags = staticPageMeta('/about');
    assert.equal(
      propContent(tags, 'og:description'),
      requireStaticPage('/about').shortDescription,
    );
  });

  test('twitter:description 是静态页的短描述', () => {
    const tags = staticPageMeta('/about');
    assert.equal(
      nameContent(tags, 'twitter:description'),
      requireStaticPage('/about').shortDescription,
    );
  });

  test('没给短描述时 og:description 回退到长描述', () => {
    const tags = pageMeta({ title: 't', description: '长', path: '/x' });
    assert.equal(propContent(tags, 'og:description'), '长');
  });

  test('og:image:alt 与 title 相同', () => {
    const tags = staticPageMeta('/writing');
    assert.equal(
      propContent(tags, 'og:image:alt'),
      requireStaticPage('/writing').title,
    );
  });

  test('canonicalPath 覆盖 canonical 与 og:url（用于 3D 重复页）', () => {
    const tags = staticPageMeta('/office/projects');
    assert.equal(canonicalHref(tags), 'https://song-zh.com/projects');
    assert.equal(propContent(tags, 'og:url'), 'https://song-zh.com/projects');
  });

  test('/office/chat 的 canonical 是 /office/chat', () => {
    assert.equal(
      canonicalHref(staticPageMeta('/office/chat')),
      'https://song-zh.com/office/chat',
    );
  });

  test('长文页使用 og:type=article、专属 OG 图和 Article JSON-LD', () => {
    assert.equal(propContent(articleTags, 'og:type'), 'article');
    assert.equal(
      propContent(articleTags, 'og:image'),
      `https://song-zh.com/og/writing-${programmingLanguages.slug}.png`,
    );
    assert.equal(jsonLdCount(articleTags), 1);
  });

  test('首页 meta 默认带站点 JSON-LD', () => {
    assert.equal(jsonLdCount(staticPageMeta('/')), 1);
  });

  test('structuredData 传数组时每个文档各输出一段 JSON-LD', () => {
    const tags = pageMeta({
      title: 't',
      description: 'd',
      path: '/x',
      structuredData: [{ '@type': 'A' }, { '@type': 'B' }],
    });
    assert.equal(jsonLdCount(tags), 2);
  });

  test('可收录页只有一个 robots，值是完整的 index 指令', () => {
    assert.deepEqual(nameContents(staticPageMeta('/'), 'robots'), [
      INDEX_ROBOTS,
    ]);
  });

  test('INDEX_ROBOTS 是约定的完整值', () => {
    assert.equal(
      INDEX_ROBOTS,
      'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1',
    );
  });

  test('noindex 页只有一个 robots，值是 noindex', () => {
    const tags = pageMeta({
      title: '404',
      description: '找不到页面',
      path: '/404',
      index: false,
    });
    assert.deepEqual(nameContents(tags, 'robots'), [NOINDEX_ROBOTS]);
  });

  test('每个页面都有 author，值是 config.site.person', () => {
    for (const path of ['/', '/about', '/office', '/office/chat']) {
      assert.deepEqual(
        nameContents(staticPageMeta(path), 'author'),
        [config.site.person],
        path,
      );
    }
    assert.deepEqual(nameContents(articleTags, 'author'), [config.site.person]);
  });

  test('文章页 article:published_time 是 publishedAt', () => {
    assert.equal(
      propContent(articleTags, 'article:published_time'),
      programmingLanguages.publishedAt,
    );
  });

  test('文章没有 updatedAt 时 article:modified_time 等于 publishedAt', () => {
    assert.equal(programmingLanguages.updatedAt, undefined);
    assert.equal(
      propContent(articleTags, 'article:modified_time'),
      programmingLanguages.publishedAt,
    );
  });

  test('文章有 updatedAt 时 modifiedTime 用 updatedAt', () => {
    assert.deepEqual(
      articleTimes({ publishedAt: '2026-01-01', updatedAt: '2026-02-01' }),
      { publishedTime: '2026-01-01', modifiedTime: '2026-02-01' },
    );
  });

  test('没有发布日期时不输出 article 时间', () => {
    assert.equal(articleTimes({}), undefined);
  });

  test('非文章页没有 article:published_time', () => {
    assert.equal(
      propContent(staticPageMeta('/writing'), 'article:published_time'),
      undefined,
    );
  });

  test('四篇文章都能生成 article 时间', () => {
    for (const post of posts) {
      assert.notEqual(articleTimes(post), undefined, post.slug);
    }
  });
});
