/**
 * 依赖输入：要检查的页面清单（地址、显示标识与检查口径）、规则约定值，以及 seo-rules.ts 的纯函数。
 * 目标输出：用 Puppeteer 渲染构建产物，读出 title、meta、h1（读屏可见性与包围盒）和 h2（是否在 article 里），
 *   逐页按规则判断，返回失败与警告。每页跑两遍：关掉 JavaScript 看预渲染 HTML，打开 JavaScript 看
 *   水合与场景就绪之后的 DOM。
 * 任务边界：只读构建产物，不修改页面。浏览器关闭 WebGL（--disable-3d-apis），办公室走静态入口，
 *   没有 GPU 的 CI 也能跑。
 */
import puppeteer, { type Page } from 'puppeteer';
import {
  checkRenderedPage,
  type PageRules,
  type RenderedPage,
  type RuleResult,
  type RuleValues,
} from './seo-rules.ts';

export type RenderedTarget = {
  readonly url: string;
  /** 失败信息里的页面标识，例如站内路径。 */
  readonly label: string;
  readonly rules: PageRules;
};

type Extracted = Omit<RenderedPage, 'label'>;

type BrowserElement = {
  readonly parentElement: BrowserElement | null;
  readonly textContent: string | null;
  readonly hidden?: boolean;
  getAttribute: (name: string) => string | null;
  hasAttribute: (name: string) => boolean;
  closest: (selector: string) => BrowserElement | null;
  getBoundingClientRect: () => { width: number; height: number };
};

type BrowserScope = {
  readonly document: {
    readonly title: string;
    querySelector: (selector: string) => BrowserElement | null;
    querySelectorAll: (selector: string) => Iterable<BrowserElement>;
  };
  getComputedStyle: (element: BrowserElement) => {
    display: string;
    visibility: string;
  };
};

/** 在页面里执行：读出 title、meta、h1 与 h2。函数体必须自包含。 */
function extractInPage(): Extracted {
  const scope = globalThis as unknown as BrowserScope;
  const doc = scope.document;
  const nodeHides = (node: BrowserElement): boolean => {
    const style = scope.getComputedStyle(node);
    return (
      node.getAttribute('aria-hidden') === 'true' ||
      node.hasAttribute('inert') ||
      node.hidden === true ||
      style.display === 'none' ||
      style.visibility === 'hidden'
    );
  };
  const hiddenFromReaders = (element: BrowserElement): boolean => {
    let node: BrowserElement | null = element;
    while (node) {
      if (nodeHides(node)) return true;
      node = node.parentElement;
    }
    return false;
  };
  const text = (element: BrowserElement) =>
    (element.textContent ?? '').replace(/\s+/g, ' ').trim();
  const metas = [...doc.querySelectorAll('head meta')]
    .map((meta) => ({
      key: meta.getAttribute('name') ?? meta.getAttribute('property') ?? '',
      content: meta.getAttribute('content') ?? '',
    }))
    .filter((meta) => meta.key);
  const h1s = [...doc.querySelectorAll('h1')].map((h1) => {
    const box = h1.getBoundingClientRect();
    return {
      text: text(h1),
      accessible: !hiddenFromReaders(h1),
      width: Math.round(box.width),
      height: Math.round(box.height),
    };
  });
  const h2s = [...doc.querySelectorAll('h2')]
    .filter((h2) => !hiddenFromReaders(h2))
    .map((h2) => ({
      text: text(h2),
      inArticle: h2.closest('article') !== null,
    }));
  const html = doc.querySelector('html');
  const canonical = doc.querySelector('link[rel="canonical"]');
  const hreflangs = [...doc.querySelectorAll('link[rel="alternate"]')]
    .map((link) => ({
      hrefLang: link.getAttribute('hreflang') ?? '',
      href: link.getAttribute('href') ?? '',
    }))
    .filter((link) => link.hrefLang);
  return {
    title: doc.title,
    metas,
    h1s,
    h2s,
    lang: html?.getAttribute('lang') ?? '',
    canonical: canonical?.getAttribute('href') ?? '',
    hreflangs,
  };
}

/** 等办公室离开加载态（关掉 WebGL 后会走静态入口），官网页面立即返回。 */
async function waitForSettled(page: Page): Promise<void> {
  try {
    await page.waitForFunction(
      () => {
        const scope = globalThis as unknown as BrowserScope;
        return scope.document.querySelector('.story-shell--loading') === null;
      },
      { timeout: 10_000 },
    );
  } catch {
    // 超时就按当前 DOM 检查，h1 规则会报出问题。
  }
}

async function readPage(
  page: Page,
  target: RenderedTarget,
  javascript: boolean,
): Promise<RenderedPage> {
  await page.setJavaScriptEnabled(javascript);
  await page.goto(target.url, { waitUntil: 'networkidle0' });
  if (javascript) await waitForSettled(page);
  const extracted = await page.evaluate(extractInPage);
  return {
    ...extracted,
    label: `${target.label}（${javascript ? '运行后' : '预渲染'}）`,
  };
}

export async function auditRendered(
  targets: readonly RenderedTarget[],
  values: RuleValues,
): Promise<RuleResult> {
  const browser = await puppeteer.launch({
    executablePath: puppeteer.executablePath(),
    headless: true,
    args: ['--no-sandbox', '--disable-dev-shm-usage', '--disable-3d-apis'],
  });
  const failures: string[] = [];
  const warnings: string[] = [];
  try {
    const page = await browser.newPage();
    await page.setViewport({ width: 1280, height: 800, deviceScaleFactor: 1 });
    for (const target of targets) {
      for (const javascript of [false, true]) {
        const rendered = await readPage(page, target, javascript);
        const result = checkRenderedPage(rendered, target.rules, values);
        failures.push(...result.failures);
        // 两遍的 h2 相同，警告只取运行后那一遍，避免重复。
        if (javascript) warnings.push(...result.warnings);
      }
    }
  } finally {
    await browser.close();
  }
  return { failures, warnings };
}
