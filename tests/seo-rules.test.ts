import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import {
  authorProblems,
  charCount,
  checkRenderedPage,
  displayWidth,
  h1Problems,
  h2Problems,
  hreflangProblems,
  langProblems,
  lengthProblems,
  type PageRules,
  type RenderedPage,
  robotsProblems,
  separatorProblems,
} from '../scripts/audit/seo-rules.ts';
import { INDEX_ROBOTS, NOINDEX_ROBOTS, pageMeta } from '../web/app/lib/meta.ts';
import { sitemapPages } from '../web/app/lib/pages.ts';
import { siteIdentity } from '../web/app/lib/site-identity.ts';

const values = {
  indexRobots: INDEX_ROBOTS,
  noindexRobots: NOINDEX_ROBOTS,
  author: siteIdentity.legalName,
};

const siteRules: PageRules = {
  indexable: true,
  article: false,
  visibleH1: true,
};
const officeRules: PageRules = {
  indexable: true,
  article: false,
  visibleH1: false,
};
const articleRules: PageRules = {
  indexable: true,
  article: true,
  visibleH1: true,
};

function page(overrides: Partial<RenderedPage> = {}): RenderedPage {
  return {
    label: '/about（运行后）',
    title: '关于 - 代码小桓',
    metas: [
      { key: 'description', content: '描述' },
      { key: 'author', content: siteIdentity.legalName },
      { key: 'robots', content: INDEX_ROBOTS },
      { key: 'og:title', content: '关于 - 代码小桓' },
    ],
    h1s: [{ text: '关于', accessible: true, width: 80, height: 30 }],
    h2s: [{ text: '负责人介绍', inArticle: false }],
    ...overrides,
  };
}

describe('显示宽度', () => {
  test('ASCII 每个字符宽度 1', () => {
    assert.equal(displayWidth('abc - 1'), 7);
  });

  test('汉字每个宽度 2', () => {
    assert.equal(displayWidth('代码小桓'), 8);
  });

  test('全角标点宽度 2', () => {
    assert.equal(displayWidth('，。、「」？'), 12);
  });

  test('中英混排按字符分别计数', () => {
    assert.equal(displayWidth('3D 线上办公室'), 3 + 10);
  });

  test('字符数按码点计', () => {
    assert.equal(charCount('Lisp（1958 年）'), 12);
  });

  test('全部 sitemap 页面的 title 显示宽度不超过 60', () => {
    for (const item of sitemapPages()) {
      assert.equal(displayWidth(item.title) <= 60, true, item.path);
    }
  });

  test('全部 sitemap 页面的长描述显示宽度不超过 160', () => {
    for (const item of sitemapPages()) {
      assert.equal(displayWidth(item.description) <= 160, true, item.path);
    }
  });
});

describe('h1 规则', () => {
  test('符合约定的页面没有失败', () => {
    assert.deepEqual(h1Problems(page(), siteRules), []);
  });

  test('两个 h1 失败', () => {
    const h1 = { text: 'a', accessible: true, width: 10, height: 10 };
    assert.equal(h1Problems(page({ h1s: [h1, h1] }), siteRules).length, 1);
  });

  test('没有 h1 失败', () => {
    assert.equal(h1Problems(page({ h1s: [] }), siteRules).length, 1);
  });

  test('对读屏不可见的 h1 失败', () => {
    const h1s = [{ text: 'a', accessible: false, width: 1, height: 1 }];
    assert.equal(
      h1Problems(page({ h1s }), officeRules)[0]?.includes('对读屏不可见'),
      true,
    );
  });

  test('官网页面 1px 视觉隐藏的 h1 失败', () => {
    const h1s = [{ text: 'a', accessible: true, width: 1, height: 1 }];
    assert.equal(
      h1Problems(page({ h1s }), siteRules)[0]?.includes('不是视觉可见'),
      true,
    );
  });

  test('办公室页面允许视觉隐藏但读屏可见的 h1', () => {
    const h1s = [{ text: '办公室', accessible: true, width: 1, height: 1 }];
    assert.deepEqual(h1Problems(page({ h1s }), officeRules), []);
  });

  test('失败信息写出页面与规则', () => {
    const [message] = h1Problems(page({ h1s: [] }), siteRules);
    assert.equal(message?.startsWith('/about（运行后） [h1]'), true);
  });
});

describe('h2 长度规则', () => {
  const long = 'Lisp（1958 年）：函数式编程的奠基者和开拓者';

  test('正文外超过 20 字的 h2 失败', () => {
    const result = h2Problems(
      page({ h2s: [{ text: long, inArticle: false }] }),
    );
    assert.equal(result.failures.length, 1);
  });

  test('文章正文里超过 20 字的 h2 只警告', () => {
    const result = h2Problems(page({ h2s: [{ text: long, inArticle: true }] }));
    assert.deepEqual(
      { failures: result.failures.length, warnings: result.warnings.length },
      { failures: 0, warnings: 1 },
    );
  });

  test('恰好 20 字的 h2 通过', () => {
    const text = '一二三四五六七八九十一二三四五六七八九十';
    assert.deepEqual(h2Problems(page({ h2s: [{ text, inArticle: false }] })), {
      failures: [],
      warnings: [],
    });
  });
});

describe('title 与 description 宽度规则', () => {
  test('显示宽度 61 的 title 失败', () => {
    assert.equal(lengthProblems(page({ title: 'a'.repeat(61) })).length, 1);
  });

  test('显示宽度 60 的 title 通过', () => {
    assert.deepEqual(lengthProblems(page({ title: '汉'.repeat(30) })), []);
  });

  test('显示宽度 162 的 description 失败', () => {
    const metas = [{ key: 'description', content: '汉'.repeat(81) }];
    assert.equal(lengthProblems(page({ metas })).length, 1);
  });
});

describe('分隔符规则', () => {
  test('title 含竖线失败', () => {
    assert.equal(
      separatorProblems(page({ title: '关于 | 代码小桓' })).length,
      1,
    );
  });

  test('og:description 含中点失败', () => {
    const metas = [{ key: 'og:description', content: '开源·文章' }];
    assert.equal(separatorProblems(page({ metas })).length, 1);
  });

  test('twitter:title 含竖线失败', () => {
    const metas = [{ key: 'twitter:title', content: 'a|b' }];
    assert.equal(separatorProblems(page({ metas })).length, 1);
  });

  test('其他 meta（如 theme-color）不检查分隔符', () => {
    const metas = [{ key: 'viewport', content: 'a|b' }];
    assert.deepEqual(separatorProblems(page({ metas })), []);
  });
});

describe('robots 规则', () => {
  test('可收录页有唯一的完整 robots 通过', () => {
    assert.deepEqual(robotsProblems(page(), siteRules, values), []);
  });

  test('可收录页有两个 robots 失败', () => {
    const metas = [
      { key: 'robots', content: INDEX_ROBOTS },
      { key: 'robots', content: INDEX_ROBOTS },
    ];
    assert.equal(robotsProblems(page({ metas }), siteRules, values).length, 1);
  });

  test('可收录页 robots 值不完整失败', () => {
    const metas = [{ key: 'robots', content: 'index, follow' }];
    assert.equal(robotsProblems(page({ metas }), siteRules, values).length, 1);
  });

  test('404 页 robots 是 noindex 通过', () => {
    const metas = [{ key: 'robots', content: NOINDEX_ROBOTS }];
    const rules = { ...siteRules, indexable: false };
    assert.deepEqual(robotsProblems(page({ metas }), rules, values), []);
  });
});

describe('作者与文章日期规则', () => {
  test('缺少 meta author 失败', () => {
    assert.equal(
      authorProblems(page({ metas: [] }), siteRules, values).length,
      1,
    );
  });

  test('文章页缺少 article:published_time 与 article:modified_time 各失败一条', () => {
    assert.equal(authorProblems(page(), articleRules, values).length, 2);
  });
});

describe('英文页 lang 与 hreflang', () => {
  test('lang 不是 en 时失败', () => {
    assert.equal(
      langProblems(page({ lang: 'zh-CN' }), { ...siteRules, lang: 'en' })
        .length,
      1,
    );
  });

  test('成对 hreflang 缺少 en 时失败', () => {
    assert.equal(
      hreflangProblems(
        page({ hreflangs: [{ hrefLang: 'zh-CN', href: '/' }] }),
        {
          ...siteRules,
          hreflang: 'pair',
        },
      ).length > 0,
      true,
    );
  });

  test('zh-only 页面出现 en 时失败', () => {
    assert.equal(
      hreflangProblems(
        page({ hreflangs: [{ hrefLang: 'en', href: '/en/writing/x' }] }),
        { ...siteRules, hreflang: 'zh-only' },
      ).length,
      1,
    );
  });
});

describe('pageMeta 输出满足渲染后规则', () => {
  test('可收录静态页的 meta 通过全部 meta 规则', () => {
    const tags = pageMeta({
      title: sitemapPages()[0]?.title ?? '',
      description: sitemapPages()[0]?.description ?? '',
      path: '/',
    });
    const metas = tags.flatMap((tag) => {
      if ('name' in tag) return [{ key: tag.name, content: tag.content }];
      if ('property' in tag) {
        return [{ key: tag.property, content: tag.content }];
      }
      return [];
    });
    const title = tags.find((tag) => 'title' in tag);
    const result = checkRenderedPage(
      page({ title: title && 'title' in title ? title.title : '', metas }),
      siteRules,
      values,
    );
    assert.deepEqual(result.failures, []);
  });
});
