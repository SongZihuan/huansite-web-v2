import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import config from '#config' with { type: 'json' };
import { siteStructuredData } from './structured-data.ts';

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

  test('Person 的 name、alternateName、url 和 sameAs 来自站点配置', () => {
    assert.deepEqual(
      {
        name: person.name,
        alternateName: person.alternateName,
        url: person.url,
        sameAs: person.sameAs,
      },
      {
        name: config.site.person,
        alternateName: config.site.legalName,
        url: 'https://song-zh.com/',
        sameAs: [config.site.x, config.site.github],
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
});
