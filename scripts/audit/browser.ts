import axe from 'axe-core';
import { launch } from 'chrome-launcher';
import lighthouse from 'lighthouse';
import puppeteer from 'puppeteer';
import { auditOfficeOverlays } from './office-axe.ts';

const chromeArgs = ['--headless=new', '--no-sandbox', '--disable-gpu'];
const puppeteerArgs = [
  '--no-sandbox',
  '--disable-dev-shm-usage',
  '--use-gl=angle',
  '--use-angle=swiftshader',
  '--enable-unsafe-swiftshader',
  '--ignore-gpu-blocklist',
];

export async function auditAxe(
  urls: string[],
  officeOrigin?: string,
): Promise<string[]> {
  const browser = await puppeteer.launch({
    executablePath: puppeteer.executablePath(),
    headless: true,
    args: puppeteerArgs,
  });
  const failures: string[] = [];
  try {
    const page = await browser.newPage();
    for (const url of urls) {
      failures.push(...(await axeUrl(page, url)));
    }
    if (officeOrigin) {
      const officePage = await browser.newPage();
      failures.push(
        ...(await auditOfficeOverlays(
          officePage,
          officeOrigin,
          axeCurrentPage,
        )),
      );
      await officePage.close();
    }
  } finally {
    await browser.close();
  }
  return failures;
}

/** Lighthouse SEO 分数。skipAudits 是要跳过的审计项 id（禁止收录的预览构建跳过 is-crawlable）。 */
export async function auditSeo(
  urls: string[],
  skipAudits: string[] = [],
): Promise<string[]> {
  const chrome = await launch({
    chromePath: puppeteer.executablePath(),
    chromeFlags: chromeArgs,
  });
  const failures: string[] = [];
  try {
    for (const url of urls) {
      failures.push(...(await seoUrl(url, chrome.port, skipAudits)));
    }
  } finally {
    await chrome.kill();
  }
  return failures;
}

async function axeCurrentPage(
  page: import('puppeteer').Page,
  label: string,
): Promise<string[]> {
  const hasAxe = await page.evaluate(() =>
    Boolean((globalThis as { axe?: unknown }).axe),
  );
  if (!hasAxe) {
    await page.addScriptTag({ content: axe.source });
  }
  const violations = await page.evaluate(readAxeViolations);
  return violations.map((item) => `${label} ${item}`);
}

async function axeUrl(
  page: import('puppeteer').Page,
  url: string,
): Promise<string[]> {
  await page.goto(url, { waitUntil: 'networkidle0' });
  return axeCurrentPage(page, url);
}

async function readAxeViolations(): Promise<string[]> {
  const scope = globalThis as {
    document?: unknown;
    axe?: {
      run: (node: unknown) => Promise<{
        violations: { id: string; help: string }[];
      }>;
    };
  };
  if (!scope.axe || scope.document === undefined) return ['axe-missing'];
  const result = await scope.axe.run(scope.document);
  return result.violations.map((item) => `${item.id}: ${item.help}`);
}

async function seoUrl(
  url: string,
  port: number,
  skipAudits: string[],
): Promise<string[]> {
  const result = await lighthouse(url, {
    port,
    output: 'json',
    onlyCategories: ['seo'],
    skipAudits,
    logLevel: 'error',
  });
  const score = result?.lhr.categories.seo?.score;
  console.log(`Lighthouse SEO ${url} ${score ?? 'missing'}`);
  if (score == null || score < 0.9) {
    return [`${url} SEO ${score ?? 'missing'}`];
  }
  return [];
}
