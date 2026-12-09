import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import config from '#config' with { type: 'json' };
import { catalog } from './catalog.ts';
import { postPath } from './post-model.ts';
import { posts, sortedPostSummaries } from './posts.ts';
import { canonical } from './site-meta.ts';
import {
  aboutStructuredData,
  articleStructuredData,
  projectsStructuredData,
  siteStructuredData,
  writingStructuredData,
} from './structured-data.ts';

const [website, organization, person] = siteStructuredData()['@graph'];

describe('结构化数据', () => {
  test('WebSite 的 name 是站名，url 是首页规范地址', () => {
    assert.deepEqual(
      { name: website.name, url: website.url },
      { name: config.site.name, url: 'https://song-zh.com/' },
    );
  });

  test('Organization 的 name 是站名，founder 只指向 Person 的 @id', () => {
    assert.deepEqual(
      { name: organization.name, founder: organization.founder },
      { name: config.site.name, founder: { '@id': person['@id'] } },
    );
  });

  test('WebSite 的 publisher 只指向 Organization 的 @id', () => {
    assert.deepEqual(website.publisher, { '@id': organization['@id'] });
  });

  test('Person 保留 alternateName、对外称呼、广州位置与 sameAs', () => {
    assert.deepEqual(
      {
        name: person.name,
        alternateName: person.alternateName,
        url: person.url,
        sameAs: person.sameAs,
        city: person.homeLocation.name,
      },
      {
        name: config.site.person,
        alternateName: config.site.legalName,
        url: 'https://song-zh.com/',
        sameAs: [config.site.x, config.site.github],
        city: '广州',
      },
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
    const post = posts.find((item) => item.slug === 'my-tech-stack');
    assert.ok(post);
    const ld = articleStructuredData(post);
    assert.equal(ld['@type'], 'Article');
    assert.equal(ld.headline, post.title);
    assert.equal(ld.datePublished, '2026-11-30');
    assert.equal(ld.dateModified, '2026-11-30');
    assert.deepEqual(ld.author, {
      '@type': 'Person',
      '@id': 'https://song-zh.com/#person',
      name: config.site.person,
      url: 'https://song-zh.com/',
    });
    assert.deepEqual(ld.image, {
      '@type': 'ImageObject',
      url: `https://song-zh.com/og/writing-${post.slug}.png`,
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
});
