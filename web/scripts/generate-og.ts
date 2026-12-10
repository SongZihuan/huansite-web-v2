/**
 * 使用 Puppeteer 将 1200×630 OG 分享图渲染为静态 PNG，写入 web/public/og/（随提交入库）。
 * 风格与官网配色一致，直接复用本机中文字体以避免豆腐块。
 * 每张图截图前检查：文字不横向溢出、整张卡不纵向溢出、标题不超过 3 行、字号不小于 56px，
 * 不满足就报错退出，不写出有问题的图。
 */
import { mkdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer';
import {
  OG_HEIGHT,
  OG_MAX_TITLE_LINES,
  OG_MIN_FONT_PX,
  OG_WIDTH,
  ogCardSpecs,
  renderOgCardHtml,
} from './build/og.ts';

const publicDir = fileURLToPath(new URL('../public/', import.meta.url));
const logoDataUri = `data:image/png;base64,${readFileSync(join(publicDir, 'icon-512.png')).toString('base64')}`;
const specs = ogCardSpecs();

type LayoutReport = {
  readonly overflowX: string[];
  readonly overflowY: boolean;
  readonly smallFonts: string[];
  readonly titleLines: number;
};

const browser = await puppeteer.launch({
  executablePath: puppeteer.executablePath(),
  headless: true,
  args: ['--no-sandbox', '--disable-dev-shm-usage'],
});

try {
  const page = await browser.newPage();
  await page.setViewport({
    width: OG_WIDTH,
    height: OG_HEIGHT,
    deviceScaleFactor: 1,
  });

  for (const spec of specs) {
    const target = join(publicDir, spec.filePath);
    mkdirSync(dirname(target), { recursive: true });
    await page.setContent(renderOgCardHtml(spec, { logoSrc: logoDataUri }), {
      waitUntil: 'load',
    });
    await page.evaluate(() => document.fonts.ready);
    const report: LayoutReport = await page.evaluate((minFont: number) => {
      const texts = [
        ...document.querySelectorAll<HTMLElement>('[data-og-text]'),
      ];
      const card = document.querySelector<HTMLElement>('.card');
      const title = document.querySelector<HTMLElement>('[data-og-title]');
      const titleLines = title
        ? Math.round(
            title.getBoundingClientRect().height /
              Number.parseFloat(getComputedStyle(title).lineHeight),
          )
        : 0;
      const rows = [...document.querySelectorAll<HTMLElement>('[data-og-row]')];
      return {
        overflowX: [...texts, ...rows, ...(card ? [card] : [])]
          .filter((el) => el.scrollWidth > el.clientWidth + 1)
          .map((el) => el.textContent ?? ''),
        overflowY: card ? card.scrollHeight > card.clientHeight + 1 : true,
        smallFonts: texts
          .filter(
            (el) => Number.parseFloat(getComputedStyle(el).fontSize) < minFont,
          )
          .map((el) => el.textContent ?? ''),
        titleLines,
      };
    }, OG_MIN_FONT_PX);
    const problems = [
      ...report.overflowX.map((text) => `横向溢出：${text}`),
      ...(report.overflowY ? ['卡片纵向溢出'] : []),
      ...report.smallFonts.map(
        (text) => `字号小于 ${OG_MIN_FONT_PX}px：${text}`,
      ),
      ...(report.titleLines > OG_MAX_TITLE_LINES
        ? [`标题 ${report.titleLines} 行`]
        : []),
    ];
    if (problems.length > 0) {
      throw new Error(`${spec.filePath} 排版不合格：${problems.join('；')}`);
    }
    await page.screenshot({ path: target, type: 'png' });
    console.log(
      `Generated ${spec.filePath} (${OG_WIDTH}x${OG_HEIGHT}, title lines ${report.titleLines})`,
    );
  }
} finally {
  await browser.close();
}
