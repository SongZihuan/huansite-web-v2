/**
 * 使用 Puppeteer 将 1200×630 OG 分享图渲染为静态 PNG，写入 web/public/og/。
 * 风格与官网配色一致，直接复用本机中文字体以避免豆腐块。
 */
import { mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer';
import {
  OG_HEIGHT,
  OG_WIDTH,
  ogCardSpecs,
  renderOgCardHtml,
} from './build/og.ts';

const publicDir = fileURLToPath(new URL('../public/', import.meta.url));
const specs = ogCardSpecs();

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
    await page.setContent(renderOgCardHtml(spec), {
      waitUntil: 'domcontentloaded',
    });
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({ path: target, type: 'png' });
    console.log(`Generated ${spec.filePath} (${OG_WIDTH}x${OG_HEIGHT})`);
  }
} finally {
  await browser.close();
}
