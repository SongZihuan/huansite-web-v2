import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import {
  htmlLang,
  localeFromPathname,
  localizeHref,
  localizePathname,
  pagePathname,
  siteHref,
  switchLocaleHref,
  zhPathFromPathname,
} from './locale.ts';

describe('localeFromPathname', () => {
  test('/ 的 locale 是 zh', () => {
    assert.equal(localeFromPathname('/'), 'zh');
  });

  test('/en 的 locale 是 en', () => {
    assert.equal(localeFromPathname('/en'), 'en');
  });

  test('/en/about 的 locale 是 en', () => {
    assert.equal(localeFromPathname('/en/about'), 'en');
  });

  test('尾斜杠 /en/ 的 locale 是 en', () => {
    assert.equal(localeFromPathname('/en/'), 'en');
  });

  test('/office 的 locale 是 zh', () => {
    assert.equal(localeFromPathname('/office'), 'zh');
  });

  test('/en.data 的 locale 是 en', () => {
    assert.equal(localeFromPathname('/en.data'), 'en');
  });
});

describe('pagePathname', () => {
  test('/en/about.data 还原成 /en/about', () => {
    assert.equal(pagePathname('/en/about.data'), '/en/about');
  });
});

describe('localizePathname', () => {
  test('/ 映射到 /en', () => {
    assert.equal(localizePathname('/', 'en'), '/en');
  });

  test('/en 映射回 /', () => {
    assert.equal(localizePathname('/en', 'zh'), '/');
  });

  test('/about 映射到 /en/about', () => {
    assert.equal(localizePathname('/about', 'en'), '/en/about');
  });

  test('/en/about 映射回 /about', () => {
    assert.equal(localizePathname('/en/about', 'zh'), '/about');
  });

  test('/businesses 映射到 /en/businesses', () => {
    assert.equal(localizePathname('/businesses', 'en'), '/en/businesses');
  });

  test('/projects 映射到 /en/projects', () => {
    assert.equal(localizePathname('/projects', 'en'), '/en/projects');
  });

  test('/writing 映射到 /en/writing', () => {
    assert.equal(localizePathname('/writing', 'en'), '/en/writing');
  });

  test('/writing/:slug 映射到 /en/writing/:slug', () => {
    assert.equal(
      localizePathname('/writing/hello-world', 'en'),
      '/en/writing/hello-world',
    );
  });

  test('/privacy 映射到 /en/privacy', () => {
    assert.equal(localizePathname('/privacy', 'en'), '/en/privacy');
  });

  test('/office 切英文落到 /en/office', () => {
    assert.equal(localizePathname('/office', 'en'), '/en/office');
  });

  test('/office/chat 切英文落到 /en/office/chat', () => {
    assert.equal(localizePathname('/office/chat', 'en'), '/en/office/chat');
  });

  test('/404 切英文落到 /en', () => {
    assert.equal(localizePathname('/404', 'en'), '/en');
  });

  test('/en/404 切回中文落到 /', () => {
    assert.equal(localizePathname('/en/404', 'zh'), '/');
  });

  test('尾斜杠 /about/ 映射到 /en/about', () => {
    assert.equal(localizePathname('/about/', 'en'), '/en/about');
  });
});

describe('localizeHref', () => {
  test('映射时保留 query 与 hash', () => {
    assert.equal(
      localizeHref('/writing/hello-world?from=nav#toc', 'en'),
      '/en/writing/hello-world?from=nav#toc',
    );
  });

  test('/en/about?x=1#top 切回中文保留 query 与 hash', () => {
    assert.equal(localizeHref('/en/about?x=1#top', 'zh'), '/about?x=1#top');
  });
});

describe('switchLocaleHref', () => {
  test('中文页切到对应英文路径', () => {
    assert.equal(switchLocaleHref('/projects'), '/en/projects');
  });

  test('英文页切回对应中文路径', () => {
    assert.equal(switchLocaleHref('/en/projects'), '/projects');
  });
});

describe('zhPathFromPathname', () => {
  test('/en/writing/hello-world 去掉前缀后是 /writing/hello-world', () => {
    assert.equal(
      zhPathFromPathname('/en/writing/hello-world'),
      '/writing/hello-world',
    );
  });
});

describe('htmlLang', () => {
  test('en 的 html lang 是 en', () => {
    assert.equal(htmlLang('en'), 'en');
  });

  test('zh 的 html lang 是 zh-CN', () => {
    assert.equal(htmlLang('zh'), 'zh-CN');
  });
});

describe('siteHref', () => {
  test('中文站内路径保持原样', () => {
    assert.equal(siteHref('/about', 'zh'), '/about');
  });

  test('英文把 /about 映射到 /en/about', () => {
    assert.equal(siteHref('/about', 'en'), '/en/about');
  });

  test('英文页的 /office 指向 /en/office', () => {
    assert.equal(siteHref('/office', 'en'), '/en/office');
  });
});
