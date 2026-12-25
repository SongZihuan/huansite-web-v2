import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import config from '@huansite/config' with { type: 'json' };
import { businesses } from './businesses.ts';
import { catalog } from './catalog.ts';
import { postPath } from './post-model.ts';
import { posts, sortedPostSummaries } from './posts.ts';
import { siteIdentity } from './site-identity.ts';
import { canonical, requireStaticPage } from './site-meta.ts';
import {
  aboutStructuredData,
  articleStructuredData,
  breadcrumbStructuredData,
  businessesStructuredData,
  projectsStructuredData,
  siteStructuredData,
  webPageStructuredData,
  writingStructuredData,
} from './structured-data.ts';

const [website, organization, person] = siteStructuredData()['@graph'];

describe('结构化数据', () => {
  test('WebSite 的 name 是站名，url 是首页规范地址', () => {
    assert.deepEqual(
      { name: website.name, url: website.url },
      { name: siteIdentity.name, url: 'https://song-zh.com/' },
    );
  });

  test('Organization 的 name 是站名，founder 只指向 Person 的 @id', () => {
    assert.deepEqual(
      { name: organization.name, founder: organization.founder },
      { name: siteIdentity.name, founder: { '@id': person['@id'] } },
    );
  });

  test('WebSite 的 publisher 只指向 Organization 的 @id', () => {
    assert.deepEqual(website.publisher, { '@id': organization['@id'] });
  });

  test('Person 的 url 是首页规范地址，homeLocation 是 profile.person.location', () => {
    assert.deepEqual(
      { url: person.url, city: person.homeLocation.name },
      { url: 'https://song-zh.com/', city: siteIdentity.location },
    );
  });

  test('Organization 的 logo 与 Person 的 image 都是 512 图标', () => {
    const logo = `${config.site.url}/icon-512.png`;
    assert.deepEqual(
      { logo: organization.logo, image: person.image },
      { logo, image: logo },
    );
  });

  test('Article 结构化数据使用文章 publishedAt 作为 datePublished 与 dateModified', () => {
    const post = posts[0];
    assert.ok(post);
    const ld = articleStructuredData(post);
    assert.equal(ld['@type'], 'Article');
    assert.equal(ld.headline, post.seoTitle ?? post.title);
    assert.equal(ld.datePublished, post.publishedAt);
    assert.equal(ld.dateModified, post.updatedAt ?? post.publishedAt);
    assert.deepEqual(ld.author, {
      '@type': 'Person',
      '@id': person['@id'],
      name: person.name,
      alternateName: person.alternateName,
      url: person.url,
      sameAs: person.sameAs,
    });
    assert.deepEqual(ld.image, {
      '@type': 'ImageObject',
      url: 'https://song-zh.com/og/default.png',
      width: 1200,
      height: 630,
    });
  });

  test('WebSite 与 Person 描述使用「负责人」「文章」，不含「创始人」「长文」', () => {
    const text = `${website.description} ${person.description}`;
    assert.equal(text.includes('负责人'), true);
    assert.equal(text.includes('创始人'), false);
    assert.equal(text.includes('长文'), false);
  });

  test('ItemList 结构化数据包含全部开源项目数量和顺序', () => {
    const ld = projectsStructuredData(catalog);
    assert.equal(ld['@type'], 'ItemList');
    assert.equal(ld.numberOfItems, catalog.length);
  });

  test('关于页 ProfilePage 的 mainEntity 与首页 Person 相同', () => {
    assert.deepEqual(aboutStructuredData().mainEntity, person);
  });

  test('关于页 ProfilePage 的 url 是关于页规范地址', () => {
    assert.equal(aboutStructuredData().url, canonical('/about'));
  });

  test('业务列表 ItemList 按顺序指向各业务规范地址', () => {
    const ld = businessesStructuredData(businesses);
    const urls = (ld.itemListElement as readonly { url: string }[]).map(
      (item) => item.url,
    );
    assert.deepEqual(
      urls,
      businesses.map((item) => item.url),
    );
  });

  test('业务列表 ItemList 的 url 是 /businesses 规范地址', () => {
    assert.equal(
      businessesStructuredData(businesses).url,
      canonical('/businesses'),
    );
  });

  test('文章列表 ItemList 按顺序指向各文章规范地址', () => {
    const ld = writingStructuredData(sortedPostSummaries);
    const urls = (ld.itemListElement as readonly { url: string }[]).map(
      (item) => item.url,
    );
    assert.deepEqual(
      urls,
      sortedPostSummaries.map((post) => canonical(postPath(post))),
    );
  });

  test('Person 的 name 是法定名 profile.person.legalName', () => {
    assert.equal(person.name, siteIdentity.legalName);
  });

  test('Person 的 alternateName 是对外称呼与站名', () => {
    assert.deepEqual(person.alternateName, [
      siteIdentity.person,
      siteIdentity.name,
    ]);
  });

  test('Person 的 sameAs 是 X 与 GitHub', () => {
    assert.deepEqual(person.sameAs, [siteIdentity.x, siteIdentity.github]);
  });

  test('Person 的 jobTitle 是 profile.person.role', () => {
    assert.equal(person.jobTitle, siteIdentity.role);
  });

  test('Person 的 description 含法定名称呼、角色与所在地', () => {
    const expected = [
      `${siteIdentity.legalName}（${siteIdentity.person}）`,
      siteIdentity.role,
      siteIdentity.location,
    ];
    assert.deepEqual(
      expected.filter((part) => !person.description.includes(part)),
      [],
    );
  });

  test('WebSite 的 description 是首页长描述', () => {
    assert.equal(website.description, requireStaticPage('/').description);
  });

  test('Article 的 description 是文章的 metaDescription', () => {
    const post = posts[0];
    assert.ok(post);
    assert.equal(articleStructuredData(post).description, post.metaDescription);
  });

  test('有英文稿的英文文章 JSON-LD 的 image.url 指向英文书桌图', () => {
    const post = posts[0];
    assert.ok(post);
    const ld = articleStructuredData({ ...post, enAvailable: true }, 'en');
    assert.equal(
      (ld.image as { url: string }).url,
      'https://song-zh.com/og/default-en.png',
    );
  });

  test('未翻译英文文章 JSON-LD 的 image.url 仍指向中文书桌图', () => {
    const post = posts[0];
    assert.ok(post);
    const ld = articleStructuredData({ ...post, enAvailable: false }, 'en');
    assert.equal(
      (ld.image as { url: string }).url,
      'https://song-zh.com/og/default.png',
    );
  });

  test('未翻译英文文章 JSON-LD 的 author @id 指向中文首页 Person', () => {
    const post = posts[0];
    assert.ok(post);
    const ld = articleStructuredData({ ...post, enAvailable: false }, 'en');
    assert.equal(
      (ld.author as { '@id': string })['@id'],
      `${canonical('/')}#person`,
    );
  });

  test('未翻译英文文章 JSON-LD 的 publisher url 是中文首页', () => {
    const post = posts[0];
    assert.ok(post);
    const ld = articleStructuredData({ ...post, enAvailable: false }, 'en');
    assert.equal((ld.publisher as { url: string }).url, canonical('/'));
  });

  test('有 seoTitle 的文章 Article headline 用 seoTitle', () => {
    const post = posts.find((item) => item.seoTitle);
    assert.ok(post?.seoTitle);
    assert.equal(articleStructuredData(post).headline, post.seoTitle);
  });

  for (const path of ['/privacy', '/office', '/office/chat']) {
    test(`${path} 的 WebPage name、url、inLanguage 与静态页一致`, () => {
      const ld = webPageStructuredData(path);
      assert.deepEqual(
        { type: ld['@type'], name: ld.name, url: ld.url, lang: ld.inLanguage },
        {
          type: 'WebPage',
          name: requireStaticPage(path).title,
          url: canonical(path),
          lang: 'zh-CN',
        },
      );
    });

    test(`${path} 的 WebPage 只用 @id 引用首页的 WebSite 与 Organization`, () => {
      const ld = webPageStructuredData(path);
      assert.deepEqual(
        { isPartOf: ld.isPartOf, about: ld.about, publisher: ld.publisher },
        {
          isPartOf: { '@id': website['@id'] },
          about: { '@id': organization['@id'] },
          publisher: { '@id': organization['@id'] },
        },
      );
    });
  }

  test('BreadcrumbList 逐级给出位置、名称与规范地址', () => {
    const ld = breadcrumbStructuredData([
      { label: '首页', to: '/' },
      { label: '文章', to: '/writing' },
      {
        label: '示例文章',
        to: `/writing/${posts[0]?.slug ?? 'sample-article'}`,
      },
    ]);
    assert.deepEqual(ld.itemListElement, [
      { '@type': 'ListItem', position: 1, name: '首页', item: canonical('/') },
      {
        '@type': 'ListItem',
        position: 2,
        name: '文章',
        item: canonical('/writing'),
      },
      {
        '@type': 'ListItem',
        position: 3,
        name: '示例文章',
        item: canonical(`/writing/${posts[0]?.slug ?? 'sample-article'}`),
      },
    ]);
  });

  test('英文首页 WebSite 的 inLanguage 是 en', () => {
    const [englishWebsite] = siteStructuredData('en')['@graph'];
    assert.equal(englishWebsite.inLanguage, 'en');
  });

  test('英文首页 WebSite 的 url 是 /en', () => {
    const [englishWebsite] = siteStructuredData('en')['@graph'];
    assert.equal(englishWebsite.url, 'https://song-zh.com/en');
  });

  test('所有 JSON-LD 序列化后是合法 JSON，@context 是 https://schema.org', () => {
    const post = posts[0];
    assert.ok(post);
    const docs = [
      siteStructuredData(),
      aboutStructuredData(),
      writingStructuredData(sortedPostSummaries),
      articleStructuredData(post),
      projectsStructuredData(catalog),
      businessesStructuredData(businesses),
      webPageStructuredData('/privacy'),
      breadcrumbStructuredData([{ label: '首页', to: '/' }]),
    ];
    for (const doc of docs) {
      const parsed = JSON.parse(JSON.stringify(doc)) as Record<string, unknown>;
      assert.equal(parsed['@context'], 'https://schema.org');
    }
  });
});
