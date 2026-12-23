import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, test } from 'node:test';
import { siteText } from '../../routes/site-text.ts';
import { siteTextEn } from '../../routes/site-text-en.ts';

const appCss = readFileSync(new URL('../../app.css', import.meta.url), 'utf8');
const heroBanner = readFileSync(
  new URL('./hero-banner.tsx', import.meta.url),
  'utf8',
);
const siteHome = readFileSync(
  new URL('../../routes/site-home.tsx', import.meta.url),
  'utf8',
);

function readRuleBlock(css: string, selector: string): string {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const match = css.match(new RegExp(`(?:^|\\n)${escaped}\\s*\\{([^}]*)\\}`));
  assert.ok(match?.[1], `未找到样式规则 ${selector}`);
  return match[1];
}

function sliceBetween(source: string, start: string, end: string): string {
  const from = source.indexOf(start);
  const to = source.indexOf(end, from + start.length);
  assert.ok(from >= 0, `未找到 ${start}`);
  assert.ok(to > from, `未找到 ${end}`);
  return source.slice(from, to);
}

const zhHandwriting = sliceBetween(heroBanner, 'zh: {', 'en: {');
const enHandwriting = sliceBetween(heroBanner, 'en: {', '} as const;');

describe('首页手写横幅图片', () => {
  test('zh 的 PNG 回退图是中文 1280 手写图', () => {
    assert.equal(
      zhHandwriting.includes("pngSrc: '/banner/home-handwriting-1280.png'"),
      true,
    );
  });

  test('zh 的 PNG srcSet 含中文 640 与 1280 手写图', () => {
    assert.equal(
      zhHandwriting.includes(
        "'/banner/home-handwriting-640.png 640w, /banner/home-handwriting-1280.png 1280w'",
      ),
      true,
    );
  });

  test('zh 的 AVIF srcSet 含中文 640 与 1280 手写图', () => {
    assert.equal(
      zhHandwriting.includes(
        "'/banner/home-handwriting-640.avif 640w, /banner/home-handwriting-1280.avif 1280w'",
      ),
      true,
    );
  });

  test('zh 手写图宽度是 1280', () => {
    assert.equal(zhHandwriting.includes('width: 1280'), true);
  });

  test('zh 手写图高度是 594', () => {
    assert.equal(zhHandwriting.includes('height: 594'), true);
  });

  test('en 的 PNG 回退图是英文 1280 手写图', () => {
    assert.equal(
      enHandwriting.includes("pngSrc: '/banner/home-handwriting-en-1280.png'"),
      true,
    );
  });

  test('en 的 PNG srcSet 含英文 640 与 1280 手写图', () => {
    assert.equal(
      enHandwriting.includes(
        "'/banner/home-handwriting-en-640.png 640w, /banner/home-handwriting-en-1280.png 1280w'",
      ),
      true,
    );
  });

  test('en 的 AVIF srcSet 含英文 640 与 1280 手写图', () => {
    assert.equal(
      enHandwriting.includes(
        "'/banner/home-handwriting-en-640.avif 640w, /banner/home-handwriting-en-1280.avif 1280w'",
      ),
      true,
    );
  });

  test('en 手写图宽度是 1280', () => {
    assert.equal(enHandwriting.includes('width: 1280'), true);
  });

  test('en 手写图高度是 632', () => {
    assert.equal(enHandwriting.includes('height: 632'), true);
  });

  test('横幅按 locale 选取手写图', () => {
    assert.equal(
      heroBanner.includes('HANDWRITING_BY_LOCALE[props.locale]'),
      true,
    );
  });

  test('首页把当前 locale 传给横幅', () => {
    assert.equal(siteHome.includes('locale={locale}'), true);
  });
});

describe('首页手写横幅读屏文案', () => {
  test('zh 读屏文案与中文手写原文一致', () => {
    assert.equal(
      siteText.heroHandwriting,
      '肠粉！炒面！！ 点进来坐坐，别逼我求你!!! 办工室可就交给你了，我要做勇敢的人去享受人生～ 小桓',
    );
  });

  test('en 读屏文案与英文手写原文一致', () => {
    assert.equal(
      siteTextEn.heroHandwriting,
      "Cheung fun! Chow mein!! Come hang out! Please, don't make me beg lol The office is all yours now — I'm taking the leap to go live my best life ~~~ Huan",
    );
  });

  test('首页横幅把当前语言的 heroHandwriting 作为读屏文案', () => {
    assert.equal(siteHome.includes('label={siteText.heroHandwriting}'), true);
  });
});

describe('首页手写横幅样式', () => {
  test('手写图宽度铺满卡片', () => {
    const block = readRuleBlock(appCss, '.retro-hero-handwriting');
    assert.equal(block.includes('width: 100%'), true);
  });

  test('手写图高度随宽度按比例缩放', () => {
    const block = readRuleBlock(appCss, '.retro-hero-handwriting');
    assert.equal(block.includes('height: auto'), true);
  });
});
