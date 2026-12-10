import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { postSeoTitle, posts } from '../../app/lib/posts.ts';
import config from '../../config.json' with { type: 'json' };
import {
  estimateLineCount,
  hostOf,
  OG_MAX_TITLE_LINES,
  OG_MIN_FONT_PX,
  OG_TITLE_MAX_WIDTH,
  type OgCardSpec,
  ogByline,
  ogCardSpecs,
  ogCardTexts,
  ogTitleLayout,
  ogTitleSegments,
  renderOgCardHtml,
} from './og.ts';

const specs = ogCardSpecs();
const host = hostOf(config.site.url);

function visibleText(html: string): string {
  return html
    .replace(/<style>[\s\S]*?<\/style>/g, '')
    .replace(/<[^>]+>/g, '')
    .replace(/&amp;/g, '&');
}

function countOf(text: string, needle: string): number {
  return text.split(needle).length - 1;
}

describe('OG 分享图清单', () => {
  test('第一张是默认分享图 og/default.png', () => {
    assert.equal(specs[0]?.filePath, 'og/default.png');
  });

  test('每篇文章都有一张专属分享图', () => {
    assert.equal(specs.length, 1 + posts.length);
    for (const post of posts) {
      assert.equal(
        specs.some((spec) => spec.filePath === `og/writing-${post.slug}.png`),
        true,
        post.slug,
      );
    }
  });

  test('默认卡的品牌名是站名', () => {
    const spec = specs[0];
    assert.equal(
      spec?.kind === 'default' ? spec.brand : null,
      config.site.name,
    );
  });

  test('文章卡的标题是 seoTitle（没有时用 title）', () => {
    for (const post of posts) {
      const spec = specs.find((s) => s.filePath.includes(post.slug));
      assert.equal(
        spec?.kind === 'article' ? spec.title : null,
        postSeoTitle(post),
        post.slug,
      );
    }
  });

  test('文章卡底部署名是「小桓 - 发布日期」', () => {
    for (const post of posts) {
      const spec = specs.find((s) => s.filePath.includes(post.slug));
      assert.equal(
        spec?.kind === 'article' ? spec.byline : null,
        `${config.site.person} - ${post.publishedAt}`,
        post.slug,
      );
    }
  });

  test('没有日期时署名只有名字', () => {
    assert.equal(ogByline('小桓', undefined), '小桓');
  });

  test('卡片文字不含中点或竖线', () => {
    for (const spec of specs) {
      for (const text of ogCardTexts(spec)) {
        assert.equal(/[·|]/.test(text), false, `${spec.filePath} ${text}`);
      }
    }
  });

  test('卡片文字不含法定名、废弃称呼与写死计数', () => {
    for (const spec of specs) {
      const combined = ogCardTexts(spec).join(' ');
      for (const word of [
        config.site.legalName,
        '长文',
        '创始人',
        'CC BY 4.0',
        '40 个',
        '4 篇',
      ]) {
        assert.equal(
          combined.includes(word),
          false,
          `${spec.filePath} ${word}`,
        );
      }
    }
  });
});

describe('OG 标题排版估算', () => {
  test('所有文章标题估算不超过 3 行', () => {
    for (const spec of specs) {
      if (spec.kind !== 'article') continue;
      assert.equal(
        ogTitleLayout(spec.title).lines <= OG_MAX_TITLE_LINES,
        true,
        spec.title,
      );
    }
  });

  test('所有文章标题字号不小于 56px', () => {
    for (const spec of specs) {
      if (spec.kind !== 'article') continue;
      assert.equal(
        ogTitleLayout(spec.title).fontSize >= OG_MIN_FONT_PX,
        true,
        spec.title,
      );
    }
  });

  test('短标题用最大字号单行', () => {
    assert.deepEqual(ogTitleLayout('分享一下我的技术栈'), {
      fontSize: 88,
      lines: 1,
    });
  });

  test('超长标题会降到更小字号', () => {
    const long = '很长的标题'.repeat(12);
    assert.equal(ogTitleLayout(long).fontSize < 88, true);
  });

  test('汉字逐字换行：12 个汉字在 6 字宽度里是 2 行', () => {
    assert.equal(estimateLineCount('一二三四五六七八九十甲乙', 10, 60), 2);
  });

  test('拉丁单词整词换行，不拆开', () => {
    assert.equal(estimateLineCount('Agent Agent', 10, 40), 2);
  });

  test('标题分词后拼回去等于原标题', () => {
    for (const post of posts) {
      const title = postSeoTitle(post);
      assert.equal(ogTitleSegments(title).join(''), title);
    }
  });

  test('标题可用宽度是 1200 减去左右留白', () => {
    assert.equal(OG_TITLE_MAX_WIDTH < 1200, true);
  });
});

describe('OG HTML 模板', () => {
  const articleSpec: OgCardSpec = {
    kind: 'article',
    filePath: 'og/test.png',
    title: 'A < B & C',
    byline: '小桓 - 2026-01-01',
  };

  test('每张卡的可见文字里域名只出现一次', () => {
    for (const spec of specs) {
      assert.equal(
        countOf(visibleText(renderOgCardHtml(spec)), host),
        1,
        spec.filePath,
      );
    }
  });

  test('文章卡转义标题里的特殊字符', () => {
    assert.equal(
      renderOgCardHtml(articleSpec).includes('&lt;<wbr> <wbr>B'),
      true,
    );
  });

  test('文章卡不渲染摘要或角标', () => {
    const html = renderOgCardHtml(articleSpec);
    assert.equal(/subtitle|badge/.test(html), false);
  });

  test('文章卡显示署名', () => {
    assert.equal(
      visibleText(renderOgCardHtml(articleSpec)).includes(articleSpec.byline),
      true,
    );
  });

  test('传入的头像出现在默认卡里', () => {
    const spec = specs[0];
    assert.ok(spec);
    assert.equal(
      renderOgCardHtml(spec, { logoSrc: 'data:image/png;base64,abc' }).includes(
        'data:image/png;base64,abc',
      ),
      true,
    );
  });

  test('模板里所有 font-size 都不小于 56px', () => {
    for (const spec of specs) {
      const sizes = [
        ...renderOgCardHtml(spec).matchAll(/font-size:\s*(\d+)px/g),
      ].map((m) => Number(m[1]));
      assert.equal(
        sizes.every((size) => size >= OG_MIN_FONT_PX),
        true,
        `${spec.filePath} ${sizes.join(',')}`,
      );
    }
  });

  test('模板不再使用橙色描边', () => {
    for (const spec of specs) {
      assert.equal(
        renderOgCardHtml(spec).includes('#ff9a1a'),
        false,
        spec.filePath,
      );
    }
  });
});
