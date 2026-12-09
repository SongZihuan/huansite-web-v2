/**
 * 依赖输入：已启动的 Puppeteer Page、本地静态站点 origin，以及复用自 browser.ts 的页面级 axe 执行器。
 * 目标输出：在 /office 体验内逐个打开主要浮层与面板（委托信、业务简介卡、咖啡机彩蛋、
 *   前台对话及提示态、文章阅读面板、项目电脑访达图标/选中/列表态）并跑 axe，返回全部违规或打开失败记录。
 * 任务边界：只做构建产物无障碍审计，不修改应用源码或业务数据。
 */
import type { Page } from 'puppeteer';

export type AxePageRunner = (page: Page, label: string) => Promise<string[]>;

type Point = readonly [number, number];

const DESK_CLICK_POINTS: readonly Point[] = [
  [720, 380],
  [520, 420],
  [640, 400],
  [450, 450],
];

const COFFEE_CLICK_POINTS: readonly Point[] = [
  [1060, 480],
  [1100, 460],
  [1000, 480],
  [1140, 500],
];

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function waitForLiveOffice(page: Page, url: string): Promise<void> {
  await page.goto(url, { waitUntil: 'networkidle0' });
  await page.waitForSelector('.story-stage-layer--ready', { timeout: 15_000 });
  await sleep(500);
}

async function closeStoryDialog(page: Page): Promise<void> {
  const closeBtn = await page.$('dialog.story-dialog[open] .story-close');
  if (closeBtn) {
    await closeBtn.click();
    await sleep(150);
  }
}

async function click3dUntilSelector(
  page: Page,
  points: readonly Point[],
  selector: string,
): Promise<boolean> {
  for (const [x, y] of points) {
    await page.mouse.click(x, y);
    await sleep(300);
    if (await page.$(selector)) return true;
  }
  return false;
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

async function auditFloorDialogs(
  page: Page,
  origin: string,
  runAxe: AxePageRunner,
): Promise<string[]> {
  const failures: string[] = [];
  await waitForLiveOffice(page, `${origin}/office/floor`);
  await ensureFixedCamera(page);

  const presets = await page.$$('.story-preset-btn');
  if (presets.length < 3) {
    return ['/office/floor 固定镜头机位按钮不足 3 个'];
  }

  await presets[1]?.click();
  await sleep(600);
  const bizOpened = await click3dUntilSelector(
    page,
    DESK_CLICK_POINTS,
    'dialog.story-dialog[open] .story-business',
  );
  if (!bizOpened) {
    failures.push('/office/floor [dialog:business] 未能打开业务简介浮层');
  } else {
    failures.push(
      ...(await runAxe(page, `${origin}/office/floor [dialog:business]`)),
    );
    await closeStoryDialog(page);
  }

  await presets[2]?.click();
  await sleep(600);
  const coffeeOpened = await click3dUntilSelector(
    page,
    COFFEE_CLICK_POINTS,
    'dialog.story-dialog[open] .story-coffee',
  );
  if (!coffeeOpened) {
    failures.push('/office/floor [dialog:coffee] 未能打开咖啡机浮层');
  } else {
    failures.push(
      ...(await runAxe(page, `${origin}/office/floor [dialog:coffee]`)),
    );
    const pourBtn = await page.$('.story-coffee button');
    if (pourBtn) {
      await pourBtn.click();
      await page.waitForSelector('.story-coffee-count', { timeout: 3_000 });
      failures.push(
        ...(await runAxe(
          page,
          `${origin}/office/floor [dialog:coffee-poured]`,
        )),
      );
    }
    await closeStoryDialog(page);
  }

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
