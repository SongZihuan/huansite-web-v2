import axe from 'axe-core';
import { launch } from 'chrome-launcher';
import lighthouse from 'lighthouse';
import puppeteer from 'puppeteer';

const chromeArgs = ['--headless=new', '--no-sandbox', '--disable-gpu'];

export async function auditAxe(urls: string[]): Promise<string[]> {
  const browser = await puppeteer.launch({
    executablePath: puppeteer.executablePath(),
    headless: true,
    args: ['--no-sandbox', '--disable-dev-shm-usage'],
  });
  const failures: string[] = [];
  try {
    const page = await browser.newPage();
    for (const url of urls) {
      failures.push(...(await axeUrl(page, url)));
    }
  } finally {
    await browser.close();
  }
  return failures;
}

export async function auditSeo(urls: string[]): Promise<string[]> {
  const chrome = await launch({
    chromePath: puppeteer.executablePath(),
    chromeFlags: chromeArgs,
  });
  const failures: string[] = [];
  try {
    for (const url of urls) failures.push(...(await seoUrl(url, chrome.port)));
  } finally {
    await chrome.kill();
  }
  return failures;
}

async function axeUrl(
  page: import('puppeteer').Page,
  url: string,
): Promise<string[]> {
  await page.goto(url, { waitUntil: 'networkidle0' });
  await page.addScriptTag({ content: axe.source });
  const violations = await page.evaluate(readAxeViolations);
  return violations.map((item) => `${url} ${item}`);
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

async function seoUrl(url: string, port: number): Promise<string[]> {
  const result = await lighthouse(url, {
    port,
    output: 'json',
    onlyCategories: ['seo'],
    logLevel: 'error',
  });
  const score = result?.lhr.categories.seo?.score;
  console.log(`Lighthouse SEO ${url} ${score ?? 'missing'}`);
  if (score == null || score < 0.9) {
    return [`${url} SEO ${score ?? 'missing'}`];
  }
  return [];
}
