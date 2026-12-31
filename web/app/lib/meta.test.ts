import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import {
  articleTimes,
  INDEX_ROBOTS,
  NOINDEX_ROBOTS,
  OG_IMAGE_HEIGHT,
  OG_IMAGE_WIDTH,
  pageMeta,
  robotsContent,
  staticPageMeta,
} from './meta.ts';
import { OG_IMAGES, pageByPath, pages, sitemapPages } from './pages.ts';
import { findPost, posts } from './posts.ts';
import { siteIdentity } from './site-identity.ts';
import {
  DEFAULT_OG_IMAGE,
  OFFICE_OG_IMAGE,
  requireStaticPage,
} from './site-meta.ts';
import {
  ENGLISH_DESK_OG_IMAGE,
  ENGLISH_OFFICE_OG_IMAGE,
  ENGLISH_OG_IMAGE,
  englishStaticPages,
} from './site-meta-en.ts';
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

function expectedSitemapOg(path: string) {
  if (path === '/en/office') return ENGLISH_DESK_OG_IMAGE;
  if (path === '/en/office/chat') return ENGLISH_OFFICE_OG_IMAGE;
  if (path.startsWith('/en')) return ENGLISH_OG_IMAGE;
  if (path === '/office/chat') return OFFICE_OG_IMAGE;
  return DEFAULT_OG_IMAGE;
}

function jsonLdCount(tags: Tags): number {
  return tags.filter((tag) => 'script:ld+json' in tag).length;
}

const articlePost = findPost(posts[0]?.slug);
assert.ok(articlePost);
const articleTags = pageMeta({
  title: '文章',
  description: articlePost.metaDescription,
  shortDescription: articlePost.shortDescription,
  path: `/writing/${articlePost.slug}`,
  type: 'article',
  article: articleTimes(articlePost),
  structuredData: articleStructuredData(articlePost),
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
    assert.equal(propContent(tags, 'og:site_name'), siteIdentity.name);
    assert.equal(propContent(tags, 'og:locale'), 'zh_CN');
    assert.equal(propContent(tags, 'og:locale:alternate'), 'en_US');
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

  test('书桌图页面的 og:image:alt 是书桌图的替代文本', () => {
    assert.equal(
      propContent(staticPageMeta('/writing'), 'og:image:alt'),
      DEFAULT_OG_IMAGE.alt,
    );
  });

  test('办公室室内图页面的 twitter:image:alt 是室内图的替代文本', () => {
    assert.equal(
      nameContent(staticPageMeta('/office/floor'), 'twitter:image:alt'),
      OFFICE_OG_IMAGE.alt,
    );
  });

  test('OG 图替代文本不含「·」或「|」', () => {
    for (const image of OG_IMAGES) {
      assert.equal(/[·|]/.test(image.alt), false, image.alt);
    }
  });

  test('3D 子页（文章阅读页除外）用办公室室内图，其余页面用书桌图', () => {
    const officeImagePaths = [
      '/office/floor',
      '/office/projects',
      '/office/chat',
    ];
    for (const page of pages) {
      const expected = officeImagePaths.includes(page.path)
        ? OFFICE_OG_IMAGE
        : DEFAULT_OG_IMAGE;
      assert.equal(page.ogImage, expected, page.path);
    }
  });

  test('/office 的 og:image 是书桌图', () => {
    assert.equal(
      propContent(staticPageMeta('/office'), 'og:image'),
      'https://song-zh.com/og/default.png',
    );
  });

  test('/office 的 title、og:title 与 twitter:title 一致', () => {
    const tags = staticPageMeta('/office');
    const titleTag = tags.find((tag) => 'title' in tag);
    const expected = requireStaticPage('/office').title;
    assert.deepEqual(
      {
        title: titleTag && 'title' in titleTag ? titleTag.title : undefined,
        ogTitle: propContent(tags, 'og:title'),
        twitterTitle: nameContent(tags, 'twitter:title'),
      },
      { title: expected, ogTitle: expected, twitterTitle: expected },
    );
  });

  test('/office/chat 的 twitter:image 是办公室室内图', () => {
    assert.equal(
      nameContent(staticPageMeta('/office/chat'), 'twitter:image'),
      'https://song-zh.com/og/office.png',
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

  test('长文页使用 og:type=article', () => {
    assert.equal(propContent(articleTags, 'og:type'), 'article');
  });

  test('长文页的 og:image 是书桌图', () => {
    assert.equal(
      propContent(articleTags, 'og:image'),
      'https://song-zh.com/og/default.png',
    );
  });

  test('长文页带一段 Article JSON-LD', () => {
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

  test('robotsContent 在全站禁止收录时，可收录页也返回 NOINDEX_ROBOTS', () => {
    assert.equal(robotsContent(true, true), NOINDEX_ROBOTS);
  });

  test('robotsContent 在全站禁止收录时，index=false 页返回 NOINDEX_ROBOTS', () => {
    assert.equal(robotsContent(false, true), NOINDEX_ROBOTS);
  });

  test('robotsContent 在未禁止收录时，未指定 index 的页返回 INDEX_ROBOTS', () => {
    assert.equal(robotsContent(undefined, false), INDEX_ROBOTS);
  });

  test('每个页面都有 author，值是 profile.person.legalName', () => {
    for (const path of ['/', '/about', '/office', '/office/chat']) {
      assert.deepEqual(
        nameContents(staticPageMeta(path), 'author'),
        [siteIdentity.legalName],
        path,
      );
    }
    assert.deepEqual(nameContents(articleTags, 'author'), [
      siteIdentity.legalName,
    ]);
  });

  test('文章页 article:published_time 是 publishedAt', () => {
    assert.equal(
      propContent(articleTags, 'article:published_time'),
      articlePost.publishedAt,
    );
  });

  test('文章没有 updatedAt 时 article:modified_time 等于 publishedAt', () => {
    const unmodified = posts.find((post) => !post.updatedAt) ?? {
      publishedAt: '2026-01-01',
    };
    assert.deepEqual(articleTimes(unmodified), {
      publishedTime: unmodified.publishedAt,
      modifiedTime: unmodified.publishedAt,
    });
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

  test('/en 的 title 取英文首页标题', () => {
    const tags = staticPageMeta('/en');
    const title = tags.find((tag) => 'title' in tag);
    assert.equal(
      title && 'title' in title
        ? title.title.includes('Independent developer')
        : false,
      true,
    );
  });

  test('/en 的 og:locale 是 en_US', () => {
    assert.equal(propContent(staticPageMeta('/en'), 'og:locale'), 'en_US');
  });

  test('/en 的 canonical 指向 /en', () => {
    assert.equal(
      canonicalHref(staticPageMeta('/en')),
      'https://song-zh.com/en',
    );
  });

  test('英文静态页的 og:image 与 twitter:image 都指向英文书桌图', () => {
    for (const page of englishStaticPages) {
      const tags = staticPageMeta(page.path);
      assert.equal(
        propContent(tags, 'og:image'),
        'https://song-zh.com/og/default-en.png',
        page.path,
      );
      assert.equal(
        nameContent(tags, 'twitter:image'),
        'https://song-zh.com/og/default-en.png',
        page.path,
      );
    }
  });

  test('英文静态页的 og:image:alt 与 twitter:image:alt 都是英文替代文本', () => {
    for (const page of englishStaticPages) {
      const tags = staticPageMeta(page.path);
      assert.equal(
        propContent(tags, 'og:image:alt'),
        ENGLISH_OG_IMAGE.alt,
        page.path,
      );
      assert.equal(
        nameContent(tags, 'twitter:image:alt'),
        ENGLISH_OG_IMAGE.alt,
        page.path,
      );
    }
  });

  test('英文 OG 图替代文本符合英文文案规范', () => {
    assert.equal(
      /\bAI\b|, China|[·|]/.test(ENGLISH_OG_IMAGE.alt),
      false,
      ENGLISH_OG_IMAGE.alt,
    );
  });

  test('英文文章页（含缺英文稿）的 og:image 与 twitter:image 指向英文书桌图且 alt 为英文', () => {
    for (const englishAvailable of [true, false]) {
      const tags = pageMeta({
        title: 'Article',
        description: 'Summary text for the article page.',
        path: '/en/writing/sample-article',
        type: 'article',
        englishAvailable,
      });
      assert.equal(
        propContent(tags, 'og:image'),
        'https://song-zh.com/og/default-en.png',
      );
      assert.equal(
        nameContent(tags, 'twitter:image'),
        'https://song-zh.com/og/default-en.png',
      );
      assert.equal(propContent(tags, 'og:image:alt'), ENGLISH_OG_IMAGE.alt);
      assert.equal(
        nameContent(tags, 'twitter:image:alt'),
        ENGLISH_OG_IMAGE.alt,
      );
    }
  });

  test('sitemapPages 中英文页用英文书桌图，中文常规页和 /office 用中文书桌图，/office/chat 用室内图', () => {
    for (const page of sitemapPages()) {
      assert.equal(page.ogImage, expectedSitemapOg(page.path), page.path);
    }
  });

  test('缺英文稿的英文文章 robots 是 noindex, follow', () => {
    const tags = pageMeta({
      title: 'Article',
      description: 'Summary text for the untranslated article page.',
      path: '/en/writing/missing-en',
      type: 'article',
      englishAvailable: false,
    });
    assert.deepEqual(nameContents(tags, 'robots'), ['noindex, follow']);
  });

  test('英文 404 显式 locale 时 og:locale 是 en_US', () => {
    const tags = pageMeta({
      title: '404 Page not found - CodeHuan',
      description: 'This address does not exist.',
      path: '/404',
      index: false,
      locale: 'en',
    });
    assert.equal(propContent(tags, 'og:locale'), 'en_US');
  });

  test('缺英文稿的英文文章 canonical 指向中文原文', () => {
    const tags = pageMeta({
      title: 'Article',
      description: 'Summary text for the untranslated article page.',
      path: '/en/writing/missing-en',
      type: 'article',
      englishAvailable: false,
    });
    assert.equal(canonicalHref(tags), 'https://song-zh.com/writing/missing-en');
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
