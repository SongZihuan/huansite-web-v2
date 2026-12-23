import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, test } from 'node:test';

const appCss = readFileSync(new URL('../../app.css', import.meta.url), 'utf8');
const siteShell = readFileSync(
  new URL('./site-shell.tsx', import.meta.url),
  'utf8',
);
const langSwitch = readFileSync(
  new URL('./lang-switch.tsx', import.meta.url),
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

describe('官网主导航办公室项样式', () => {
  test('app.css 不含 retro-nav-office 选择器', () => {
    assert.equal(appCss.includes('retro-nav-office'), false);
  });

  test('官网主导航默认链接规则不含橙色背景', () => {
    const block = readRuleBlock(appCss, '.retro-site .retro-mainnav a');
    assert.equal(/orange/i.test(block), false);
  });
});

describe('官网页脚版权', () => {
  test('页脚版权段源码渲染 copyrightYears', () => {
    const footer = sliceBetween(siteShell, 'retro-footer', '</footer>');
    const copyright = sliceBetween(footer, '<p>', '</p>');
    assert.equal(copyright.includes('{copyrightYears}'), true);
  });

  test('页脚版权段源码渲染 footerCopyrightSymbol', () => {
    const footer = sliceBetween(siteShell, 'retro-footer', '</footer>');
    const copyright = sliceBetween(footer, '<p>', '</p>');
    assert.equal(copyright.includes('{text.footerCopyrightSymbol}'), true);
  });

  test('页脚版权段源码不含 brandCopyEn.copyright', () => {
    const footer = sliceBetween(siteShell, 'retro-footer', '</footer>');
    const copyright = sliceBetween(footer, '<p>', '</p>');
    assert.equal(copyright.includes('brandCopyEn.copyright'), false);
  });

  test('页脚版权段源码不含按语言分支', () => {
    const footer = sliceBetween(siteShell, 'retro-footer', '</footer>');
    const copyright = sliceBetween(footer, '<p>', '</p>');
    assert.equal(copyright.includes("locale === 'en'"), false);
  });
});

describe('官网语言切换布局', () => {
  test('顶栏品牌栏源码含 LangSwitch', () => {
    const masthead = sliceBetween(siteShell, 'retro-masthead', 'retro-mainnav');
    assert.equal(masthead.includes('<LangSwitch'), true);
  });

  test('主导航源码不含 LangSwitch', () => {
    const mainnav = sliceBetween(siteShell, 'retro-mainnav', '</nav>');
    assert.equal(mainnav.includes('LangSwitch'), false);
  });

  test('页脚菜单源码最后一个 li 含 LangSwitch', () => {
    const footer = sliceBetween(siteShell, 'retro-footer', '</footer>');
    const list = sliceBetween(footer, '<ul>', '</ul>');
    const lastItem = list.slice(list.lastIndexOf('<li>'));
    assert.equal(lastItem.includes('<LangSwitch'), true);
  });

  test('页脚源码在菜单列表前不含独立 LangSwitch', () => {
    const footer = sliceBetween(siteShell, 'retro-footer', '<ul>');
    assert.equal(footer.includes('LangSwitch'), false);
  });

  test('页脚语言切换根节点是 span', () => {
    assert.equal(
      langSwitch.includes('<span className="retro-lang retro-lang-footer">'),
      true,
    );
  });

  test('品牌栏语言切换源码含切换语言读屏文案', () => {
    assert.equal(langSwitch.includes('copy.switchToEn'), true);
  });

  test('品牌栏语言切换链接本身不声明 lang', () => {
    const masthead = sliceBetween(
      langSwitch,
      'function MastheadLangSwitch',
      'function FooterLangSwitch',
    );
    assert.equal(masthead.includes('\n      lang='), false);
  });

  test('品牌栏使用左右对齐的 flex', () => {
    const block = readRuleBlock(appCss, '.retro-masthead');
    assert.equal(block.includes('justify-content: space-between'), true);
  });

  test('品牌 Logo 不收缩到小于自身内容宽度', () => {
    const block = readRuleBlock(appCss, '.retro-site .retro-logo');
    assert.equal(block.includes('flex-shrink: 0'), true);
  });

  test('app.css 不含 retro-lang-nav-item 选择器', () => {
    assert.equal(appCss.includes('retro-lang-nav-item'), false);
  });

  test('品牌栏语言切换使用浅蓝描边', () => {
    const block = readRuleBlock(
      appCss,
      '.retro-site .retro-masthead .retro-lang-masthead',
    );
    assert.equal(block.includes('border: 1px solid var(--retro-line)'), true);
  });

  test('品牌栏语言切换不含白色高亮底规则', () => {
    assert.equal(
      appCss.includes('.retro-masthead .retro-lang [aria-current="true"]'),
      false,
    );
  });

  test('页脚当前语言使用加粗纯白', () => {
    const block = readRuleBlock(
      appCss,
      '.retro-footer .retro-lang [aria-current="true"]',
    );
    assert.equal(block.includes('font-weight: bold'), true);
  });
});
