/**
 * 依赖输入：已启动的 Puppeteer Page、本地静态站点 origin，以及复用自 browser.ts 的页面级 axe 执行器。
 * 目标输出：在 /office 体验内逐个打开主要浮层与面板（委托信、业务简介卡、咖啡机彩蛋、
 *   前台对话及提示态、文章阅读面板、项目电脑访达图标/选中/列表态）并跑 axe，返回全部违规或打开失败记录。
 * 任务边界：只做构建产物无障碍审计，不修改应用源码或业务数据。
 */
import type { Page } from 'puppeteer';

export type AxePageRunner = (page: Page, label: string) => Promise<string[]>;

type Point = readonly [number, number];

type GridSpec = {
  readonly minX: number;
  readonly maxX: number;
  readonly minY: number;
  readonly maxY: number;
  readonly step: number;
  readonly center: Point;
};

type BrowserRect = {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
};

type BrowserElementLike = {
  readonly textContent: string | null;
  readonly classList?: { contains: (name: string) => boolean };
  readonly getBoundingClientRect?: () => BrowserRect;
  readonly blur?: () => void;
};

type BrowserScope = {
  readonly innerWidth?: number;
  readonly innerHeight?: number;
  readonly localStorage?: { clear: () => void };
  readonly sessionStorage?: { clear: () => void };
  readonly document?: {
    readonly activeElement?: BrowserElementLike | null;
    querySelector: (selector: string) => BrowserElementLike | null;
    querySelectorAll: (selector: string) => readonly BrowserElementLike[];
  };
};

type ScanResult = {
  readonly opened: boolean;
  readonly totalClicks: number;
};

const DESK_SCAN_GRID: GridSpec = {
  minX: 380,
  maxX: 900,
  minY: 300,
  maxY: 520,
  step: 30,
  center: [720, 380],
};

const COFFEE_SCAN_GRID: GridSpec = {
  minX: 900,
  maxX: 1240,
  minY: 380,
  maxY: 600,
  step: 30,
  center: [1090, 465],
};

const SETTLE_POLL_MS = 300;
const SETTLE_UNCHANGED_MS = 1800;
const SETTLE_MAX_MS = 2400;
const RETRY_WAIT_MS = 1500;
const CLICK_SETTLE_MS = 150;

function buildScanPoints(spec: GridSpec): readonly Point[] {
  const points: Point[] = [];
  for (let x = spec.minX; x <= spec.maxX; x += spec.step) {
    for (let y = spec.minY; y <= spec.maxY; y += spec.step) {
      points.push([x, y]);
    }
  }
  const [cx, cy] = spec.center;
  points.sort((a, b) => {
    const da = (a[0] - cx) ** 2 + (a[1] - cy) ** 2;
    const db = (b[0] - cx) ** 2 + (b[1] - cy) ** 2;
    return da - db || a[1] - b[1] || a[0] - b[0];
  });
  return points;
}

const DESK_CLICK_POINTS = buildScanPoints(DESK_SCAN_GRID);
const COFFEE_CLICK_POINTS = buildScanPoints(COFFEE_SCAN_GRID);

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function framesEqual(a: Uint8Array | null, b: Uint8Array | null): boolean {
  if (!a || !b) return false;
  return Buffer.compare(a, b) === 0;
}

async function captureCanvasFrame(page: Page): Promise<Uint8Array | null> {
  try {
    const canvas = await page.$('canvas');
    if (!canvas) return null;
    return await canvas.screenshot();
  } catch {
    return null;
  }
}

async function countOpenDialogs(page: Page): Promise<number> {
  return page.$$eval('dialog[open]', (els) => els.length);
}

async function waitForDialogsClosed(page: Page): Promise<void> {
  const deadline = Date.now() + 2_000;
  let pressedEscape = false;
  while (Date.now() < deadline) {
    if ((await countOpenDialogs(page)) === 0) return;
    if (!pressedEscape && deadline - Date.now() < 1_000) {
      pressedEscape = true;
      await page.keyboard.press('Escape');
    }
    await sleep(100);
  }
}

async function closeStoryDialog(page: Page): Promise<void> {
  const closeBtn = await page.$('dialog.story-dialog[open] .story-close');
  if (closeBtn) {
    await closeBtn.click();
  } else if ((await countOpenDialogs(page)) > 0) {
    await page.keyboard.press('Escape');
  } else {
    return;
  }
  await waitForDialogsClosed(page);
  await sleep(150);
}

async function clearOfficeState(page: Page): Promise<void> {
  if (!page.url().startsWith('http')) return;
  await closeStoryDialog(page);
  await page.evaluate(() => {
    const scope = globalThis as BrowserScope;
    scope.document?.activeElement?.blur?.();
    try {
      scope.localStorage?.clear();
      scope.sessionStorage?.clear();
    } catch {
      // 忽略无权访问存储的上下文。
    }
  });
}

async function waitForLiveOffice(page: Page, url: string): Promise<void> {
  await clearOfficeState(page);
  await page.goto(url, { waitUntil: 'networkidle0' });
  await page.waitForSelector('.story-stage-layer--ready', { timeout: 15_000 });
  await sleep(500);
}

async function waitForPresetActive(
  page: Page,
  presetIndex: number,
): Promise<void> {
  try {
    await page.waitForFunction(
      (idx: number) => {
        const doc = (globalThis as BrowserScope).document;
        const buttons = doc?.querySelectorAll('.story-preset-btn');
        return Boolean(
          buttons?.[idx]?.classList?.contains('story-preset-btn--active'),
        );
      },
      { timeout: 3_000 },
      presetIndex,
    );
  } catch {
    // 诊断会在扫描失败时上报当前激活预设。
  }
}

async function waitForCanvasChange(
  page: Page,
  beforeFrame: Uint8Array | null,
  deadline: number,
): Promise<{ readonly changed: boolean; readonly frame: Uint8Array | null }> {
  let frame = await captureCanvasFrame(page);
  if (!beforeFrame) return { changed: true, frame };
  while (Date.now() < deadline) {
    if (frame && !framesEqual(beforeFrame, frame)) {
      return { changed: true, frame };
    }
    await sleep(SETTLE_POLL_MS);
    frame = await captureCanvasFrame(page);
  }
  return { changed: false, frame };
}

async function waitForCanvasStable(
  page: Page,
  initialFrame: Uint8Array | null,
  deadline: number,
): Promise<void> {
  let prev = initialFrame;
  let stableHits = 0;
  while (Date.now() < deadline) {
    await sleep(SETTLE_POLL_MS);
    const curr = await captureCanvasFrame(page);
    if (framesEqual(prev, curr)) {
      stableHits += 1;
      if (stableHits >= 2) return;
    } else {
      stableHits = 0;
      prev = curr;
    }
  }
}

async function waitForCameraSettled(
  page: Page,
  beforeFrame: Uint8Array | null,
): Promise<void> {
  const start = Date.now();
  await sleep(SETTLE_POLL_MS);
  const { changed, frame } = await waitForCanvasChange(
    page,
    beforeFrame,
    start + SETTLE_UNCHANGED_MS,
  );
  if (!changed) return;
  await waitForCanvasStable(page, frame, start + SETTLE_MAX_MS);
}

async function selectCameraPreset(
  page: Page,
  presetIndex: number,
): Promise<boolean> {
  const presets = await page.$$('.story-preset-btn');
  const target = presets[presetIndex];
  if (!target) return false;
  const before = await captureCanvasFrame(page);
  await target.click();
  await waitForPresetActive(page, presetIndex);
  await waitForCameraSettled(page, before);
  return true;
}

async function recoverUnexpectedOverlay(
  page: Page,
  presetIndex: number,
): Promise<void> {
  if ((await countOpenDialogs(page)) > 0) {
    const before = await captureCanvasFrame(page);
    await closeStoryDialog(page);
    await page.mouse.move(8, 8);
    await waitForCameraSettled(page, before);
    return;
  }
  const panelClose = await page.$('.story-panel-close');
  if (!panelClose) return;
  await panelClose.click();
  await page.waitForSelector('.story-preset-btn', { timeout: 5_000 });
  await page.mouse.move(8, 8);
  await selectCameraPreset(page, presetIndex);
}

async function scanPointsUntilDialog(
  page: Page,
  points: readonly Point[],
  selector: string,
  presetIndex: number,
): Promise<ScanResult> {
  let totalClicks = 0;
  for (const [x, y] of points) {
    await page.mouse.click(x, y);
    totalClicks += 1;
    await sleep(CLICK_SETTLE_MS);
    if (await page.$(selector)) {
      return { opened: true, totalClicks };
    }
    await recoverUnexpectedOverlay(page, presetIndex);
  }
  return { opened: false, totalClicks };
}

async function openFloorDialogWithRetry(
  page: Page,
  presetIndex: number,
  points: readonly Point[],
  selector: string,
): Promise<ScanResult> {
  await selectCameraPreset(page, presetIndex);
  const first = await scanPointsUntilDialog(
    page,
    points,
    selector,
    presetIndex,
  );
  if (first.opened) return first;

  await recoverUnexpectedOverlay(page, presetIndex);
  await sleep(RETRY_WAIT_MS);
  const bouncePreset = presetIndex === 0 ? 1 : 0;
  await selectCameraPreset(page, bouncePreset);
  await selectCameraPreset(page, presetIndex);
  const second = await scanPointsUntilDialog(
    page,
    points,
    selector,
    presetIndex,
  );
  return {
    opened: second.opened,
    totalClicks: first.totalClicks + second.totalClicks,
  };
}

async function collectFloorDiagnostics(
  page: Page,
  totalClicks: number,
): Promise<string> {
  const viewport = page.viewport();
  const openDialogs = await countOpenDialogs(page);
  const dom = await page.evaluate(() => {
    const scope = globalThis as BrowserScope;
    const doc = scope.document;
    const activePreset =
      doc?.querySelector('.story-preset-btn--active')?.textContent?.trim() ??
      null;
    const rawRect = doc?.querySelector('canvas')?.getBoundingClientRect?.();
    const canvasRect = rawRect
      ? {
          x: Math.round(rawRect.x),
          y: Math.round(rawRect.y),
          width: Math.round(rawRect.width),
          height: Math.round(rawRect.height),
        }
      : null;
    const stageReady = Boolean(doc?.querySelector('.story-stage-layer--ready'));
    return {
      innerWidth: scope.innerWidth ?? 0,
      innerHeight: scope.innerHeight ?? 0,
      activePreset,
      canvasRect,
      stageReady,
    };
  });
  const vpText = viewport
    ? `${viewport.width}x${viewport.height}`
    : `${dom.innerWidth}x${dom.innerHeight}`;
  const rectText = dom.canvasRect
    ? `${dom.canvasRect.x},${dom.canvasRect.y},${dom.canvasRect.width}x${dom.canvasRect.height}`
    : 'none';
  return [
    `viewport=${vpText}`,
    `preset=${dom.activePreset ?? 'none'}`,
    `clicks=${totalClicks}`,
    `openDialogs=${openDialogs}`,
    `canvasRect=${rectText}`,
    `stageReady=${dom.stageReady}`,
  ].join(', ');
}

async function auditLetterDialog(
  page: Page,
  origin: string,
  runAxe: AxePageRunner,
): Promise<string[]> {
  await waitForLiveOffice(page, `${origin}/office`);
  const skipBtn = await page.$('.story-intro-actions button');
  if (skipBtn) {
    await skipBtn.click();
    await page.waitForSelector('.story-desk-sr-actions', { timeout: 5_000 });
  }
  const letterBtn = await page.$(
    '.story-desk-sr-actions button[data-desk-action="letter"]',
  );
  if (!letterBtn) return ['/office [letter] 未找到阅读委托信无障碍按钮'];
  await letterBtn.focus();
  await page.keyboard.press('Enter');
  await page.waitForSelector('dialog.story-dialog--paper[open]', {
    timeout: 5_000,
  });
  const violations = await runAxe(page, `${origin}/office [dialog:letter]`);
  await closeStoryDialog(page);
  return violations;
}

async function ensureFixedCamera(page: Page): Promise<void> {
  const presets = await page.$$('.story-preset-btn');
  if (presets.length >= 3) return;
  const toggle = await page.$('.story-mode-toggle');
  if (!toggle) return;
  await toggle.click();
  await page.waitForSelector('.story-preset-btn', { timeout: 5_000 });
}

async function auditBusinessDialog(
  page: Page,
  origin: string,
  runAxe: AxePageRunner,
): Promise<string[]> {
  const scan = await openFloorDialogWithRetry(
    page,
    1,
    DESK_CLICK_POINTS,
    'dialog.story-dialog[open] .story-business',
  );
  if (!scan.opened) {
    const diag = await collectFloorDiagnostics(page, scan.totalClicks);
    return [`/office/floor [dialog:business] 未能打开业务简介浮层（${diag}）`];
  }
  const violations = await runAxe(
    page,
    `${origin}/office/floor [dialog:business]`,
  );
  await closeStoryDialog(page);
  return violations;
}

async function auditCoffeeDialog(
  page: Page,
  origin: string,
  runAxe: AxePageRunner,
): Promise<string[]> {
  const scan = await openFloorDialogWithRetry(
    page,
    2,
    COFFEE_CLICK_POINTS,
    'dialog.story-dialog[open] .story-coffee',
  );
  if (!scan.opened) {
    const diag = await collectFloorDiagnostics(page, scan.totalClicks);
    return [`/office/floor [dialog:coffee] 未能打开咖啡机浮层（${diag}）`];
  }
  const failures = await runAxe(page, `${origin}/office/floor [dialog:coffee]`);
  const pourBtn = await page.$('.story-coffee button');
  if (pourBtn) {
    await pourBtn.click();
    await page.waitForSelector('.story-coffee-count', { timeout: 3_000 });
    failures.push(
      ...(await runAxe(page, `${origin}/office/floor [dialog:coffee-poured]`)),
    );
  }
  await closeStoryDialog(page);
  return failures;
}

async function auditFloorDialogs(
  page: Page,
  origin: string,
  runAxe: AxePageRunner,
): Promise<string[]> {
  await waitForLiveOffice(page, `${origin}/office/floor`);
  await ensureFixedCamera(page);

  const presets = await page.$$('.story-preset-btn');
  if (presets.length < 3) {
    return ['/office/floor 固定镜头机位按钮不足 3 个'];
  }

  const failures: string[] = [];
  failures.push(...(await auditBusinessDialog(page, origin, runAxe)));
  failures.push(...(await auditCoffeeDialog(page, origin, runAxe)));
  return failures;
}

async function auditChatAndWritingPanels(
  page: Page,
  origin: string,
  runAxe: AxePageRunner,
): Promise<string[]> {
  const failures: string[] = [];
  await waitForLiveOffice(page, `${origin}/office/chat`);
  await page.waitForSelector('.story-panel--chat', { timeout: 5_000 });
  failures.push(
    ...(await runAxe(page, `${origin}/office/chat [panel:chat-initial]`)),
  );

  const postLink = await page.$('.chat-posts a');
  if (!postLink) {
    failures.push('/office/chat [panel:writing] 未找到推荐文章链接');
  } else {
    await postLink.click();
    await page.waitForSelector('.story-panel--writing', { timeout: 5_000 });
    await sleep(300);
    failures.push(
      ...(await runAxe(page, `${origin}/office/writing [panel:writing]`)),
    );
    await page.click('.story-panel--writing .story-panel-close');
    await page.waitForSelector('.story-panel--chat', { timeout: 5_000 });
  }

  const suggestion = await page.$('.chat-suggestions button');
  if (!suggestion) {
    failures.push('/office/chat [panel:chat-started] 未找到建议问题按钮');
  } else {
    await suggestion.click();
    await page.waitForSelector('.chat-notice', { timeout: 5_000 });
    failures.push(
      ...(await runAxe(page, `${origin}/office/chat [panel:chat-started]`)),
    );
  }

  return failures;
}

async function auditProjectsPanel(
  page: Page,
  origin: string,
  runAxe: AxePageRunner,
): Promise<string[]> {
  const failures: string[] = [];
  await waitForLiveOffice(page, `${origin}/office/projects`);
  await page.waitForSelector('.story-panel--projects', { timeout: 5_000 });
  failures.push(
    ...(await runAxe(page, `${origin}/office/projects [panel:projects-icons]`)),
  );

  const firstItem = await page.$('.finder-item');
  if (!firstItem) {
    failures.push('/office/projects [panel:projects-selected] 未找到项目条目');
  } else {
    await firstItem.click();
    await sleep(200);
    failures.push(
      ...(await runAxe(
        page,
        `${origin}/office/projects [panel:projects-selected]`,
      )),
    );
  }

  const listBtn = await page.$('.finder-view-btn:last-child');
  if (listBtn) {
    await listBtn.click();
    await sleep(200);
    failures.push(
      ...(await runAxe(
        page,
        `${origin}/office/projects [panel:projects-list]`,
      )),
    );
  }

  return failures;
}

export async function auditOfficeOverlays(
  page: Page,
  origin: string,
  runAxe: AxePageRunner,
): Promise<string[]> {
  await page.setViewport({ width: 1280, height: 800, deviceScaleFactor: 1 });
  const failures: string[] = [];
  failures.push(...(await auditLetterDialog(page, origin, runAxe)));
  failures.push(...(await auditFloorDialogs(page, origin, runAxe)));
  failures.push(...(await auditChatAndWritingPanels(page, origin, runAxe)));
  failures.push(...(await auditProjectsPanel(page, origin, runAxe)));
  return failures;
}
