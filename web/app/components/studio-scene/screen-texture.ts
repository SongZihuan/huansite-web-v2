/**
 * 依赖输入：浏览器 Canvas2D 上下文、当前滚动时间与工作室副屏遥测数据（GitHub 贡献日历与 X 粉丝数）。
 * 目标输出：程序化生成的显示器实时代码贴图、副屏遥测贴图、深色胡桃木桌面纹理与柔光贴图。
 * 任务边界：纯本地 CanvasTexture 生成与更新，不发起任何外部网络请求。
 */
import * as THREE from 'three';
import {
  type ContributionWeek,
  type HeatLevel,
  heatLevel,
  maxCountInWeeks,
  recentContributionWeeks,
  weekRangeLabel,
} from '#/lib/contributions.ts';
import type { Contributions } from '#/lib/github-data.ts';
import type { XFollowers } from '#/lib/social.ts';
import { text } from './text.ts';

export type StudioTelemetry = {
  readonly contributions: Contributions | null;
  readonly xFollowers: XFollowers | null;
};

type CodeLine = {
  readonly tokens: readonly { readonly text: string; readonly color: string }[];
};

const CODE_LINES: readonly CodeLine[] = [
  {
    tokens: [
      { text: 'import', color: '#c084fc' },
      { text: ' { createAnchor, openPortal } ', color: '#e2e8f0' },
      { text: 'from', color: '#c084fc' },
      { text: " './world-kernel.ts';", color: '#86efac' },
    ],
  },
  { tokens: [{ text: '', color: '#94a3b8' }] },
  {
    tokens: [
      { text: '// ', color: '#64748b' },
      { text: text.codeComment, color: '#64748b' },
    ],
  },
  {
    tokens: [
      { text: 'const ', color: '#c084fc' },
      { text: 'SECTORS', color: '#38bdf8' },
      { text: ' = [', color: '#94a3b8' },
    ],
  },
  {
    tokens: [
      { text: '  { id: ', color: '#94a3b8' },
      { text: "'projects'", color: '#86efac' },
      { text: ', route: ', color: '#94a3b8' },
      { text: "'/projects'", color: '#fbbf24' },
      { text: ', beacon: ', color: '#94a3b8' },
      { text: '0x38bdf8', color: '#f472b6' },
      { text: ' },', color: '#94a3b8' },
    ],
  },
  {
    tokens: [
      { text: '  { id: ', color: '#94a3b8' },
      { text: "'writing'", color: '#86efac' },
      { text: ',  route: ', color: '#94a3b8' },
      { text: "'/writing/anchor'", color: '#fbbf24' },
      { text: ', beacon: ', color: '#94a3b8' },
      { text: '0xf59e0b', color: '#f472b6' },
      { text: ' },', color: '#94a3b8' },
    ],
  },
  {
    tokens: [
      { text: '  { id: ', color: '#94a3b8' },
      { text: "'chat'", color: '#86efac' },
      { text: ',     route: ', color: '#94a3b8' },
      { text: "'/chat'", color: '#fbbf24' },
      { text: ', beacon: ', color: '#94a3b8' },
      { text: '0x34d399', color: '#f472b6' },
      { text: ' },', color: '#94a3b8' },
    ],
  },
  { tokens: [{ text: '] as const;', color: '#94a3b8' }] },
  { tokens: [{ text: '', color: '#94a3b8' }] },
  {
    tokens: [
      { text: 'export async function ', color: '#c084fc' },
      { text: 'bootCodeWorld', color: '#38bdf8' },
      { text: '(desk: StudioDesk) {', color: '#e2e8f0' },
    ],
  },
  {
    tokens: [
      { text: '  const ', color: '#c084fc' },
      { text: 'field', color: '#e2e8f0' },
      { text: ' = ', color: '#94a3b8' },
      { text: 'createAnchor', color: '#38bdf8' },
      { text: '({ radius: ', color: '#94a3b8' },
      { text: '38', color: '#fbbf24' },
      { text: ', horizon: ', color: '#94a3b8' },
      { text: "'obsidian'", color: '#86efac' },
      { text: ' });', color: '#94a3b8' },
    ],
  },
  {
    tokens: [
      { text: '  for ', color: '#c084fc' },
      { text: '(const sector ', color: '#e2e8f0' },
      { text: 'of ', color: '#c084fc' },
      { text: 'SECTORS', color: '#38bdf8' },
      { text: ') {', color: '#e2e8f0' },
    ],
  },
  {
    tokens: [
      { text: '    field.', color: '#e2e8f0' },
      { text: 'mountMonolith', color: '#38bdf8' },
      { text: '(sector.id, sector.beacon);', color: '#e2e8f0' },
    ],
  },
  { tokens: [{ text: '  }', color: '#e2e8f0' }] },
  {
    tokens: [
      { text: '  await ', color: '#c084fc' },
      { text: 'openPortal', color: '#38bdf8' },
      { text: '(desk.monitor, field);', color: '#e2e8f0' },
    ],
  },
  {
    tokens: [
      { text: '  return ', color: '#c084fc' },
      { text: 'field.launchCraft();', color: '#34d399' },
    ],
  },
  { tokens: [{ text: '}', color: '#e2e8f0' }] },
  { tokens: [{ text: '', color: '#94a3b8' }] },
  {
    tokens: [
      { text: '❯ ', color: '#34d399' },
      { text: 'pnpm run world --enter', color: '#f8fafc' },
    ],
  },
  {
    tokens: [
      { text: '  [OK] ', color: '#34d399' },
      { text: 'shader pipeline compiled  0.4ms', color: '#94a3b8' },
    ],
  },
  {
    tokens: [
      { text: '  [OK] ', color: '#34d399' },
      { text: '3 landmarks synchronized  ready for entry', color: '#38bdf8' },
    ],
  },
];

export type CodeScreenController = {
  readonly texture: THREE.CanvasTexture;
  readonly update: (
    elapsed: number,
    hovered: boolean,
    ready: boolean,
    portalProgress: number,
  ) => void;
  readonly dispose: () => void;
};

function drawEditorChrome(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  hovered: boolean,
): void {
  const bgGrad = ctx.createLinearGradient(0, 0, 0, h);
  bgGrad.addColorStop(0, '#070c16');
  bgGrad.addColorStop(1, '#0b1322');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, w, h);

  const glow = ctx.createRadialGradient(
    w * 0.5,
    h * 0.45,
    40,
    w * 0.5,
    h * 0.45,
    w * 0.62,
  );
  glow.addColorStop(0, `rgba(56, 189, 248, ${hovered ? 0.24 : 0.14})`);
  glow.addColorStop(0.6, 'rgba(14, 165, 233, 0.05)');
  glow.addColorStop(1, 'rgba(7, 12, 22, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, w, h);

  ctx.fillStyle = '#0d1628';
  ctx.fillRect(0, 0, w, 42);
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(0, 41, w, 1);

  const dots = ['#475569', '#64748b', '#38bdf8'];
  for (let i = 0; i < dots.length; i++) {
    ctx.beginPath();
    ctx.arc(24 + i * 20, 21, 5, 0, Math.PI * 2);
    ctx.fillStyle = dots[i] ?? '#475569';
    ctx.fill();
  }

  ctx.font = '600 14px "SF Mono", "JetBrains Mono", ui-monospace, monospace';
  ctx.fillStyle = '#94a3b8';
  ctx.fillText('world-kernel.ts  —  song-zh.com', 96, 26);

  ctx.fillStyle = hovered ? '#38bdf8' : '#34d399';
  ctx.fillText('● LIVE', w - 92, 26);

  ctx.fillStyle = '#09101d';
  ctx.fillRect(0, 42, 62, h - 102);
}

function drawCodeRow(
  ctx: CanvasRenderingContext2D,
  line: CodeLine,
  lineNumber: number,
  y: number,
  showCursor: boolean,
): void {
  ctx.fillStyle = '#334155';
  ctx.fillText(String(lineNumber).padStart(2, '0'), 20, y);

  let x = 82;
  for (const token of line.tokens) {
    ctx.fillStyle = token.color;
    ctx.fillText(token.text, x, y);
    x += ctx.measureText(token.text).width;
  }

  if (showCursor) {
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(x + 4, y - 15, 9, 19);
  }
}

function drawScrollingCode(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  elapsed: number,
): void {
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 44, w, h - 106);
  ctx.clip();

  const lineH = 26;
  const totalH = CODE_LINES.length * lineH;
  const scrollPx = (elapsed * 18) % totalH;
  const cursorOn = Math.floor(elapsed * 2.4) % 2 === 0;
  ctx.font = '500 17px "SF Mono", "JetBrains Mono", ui-monospace, monospace';

  for (let repeat = 0; repeat < 2; repeat++) {
    for (let i = 0; i < CODE_LINES.length; i++) {
      const line = CODE_LINES[i];
      const y = 76 + i * lineH + repeat * totalH - scrollPx;
      if (!line || y < 36 || y > h - 54) continue;
      drawCodeRow(ctx, line, i + 1, y, i === 18 && cursorOn);
    }
  }
  ctx.restore();
}

function statusPromptLabel(ready: boolean, portalProgress: number): string {
  if (portalProgress > 0) return text.screenPortal;
  if (!ready) return text.screenBooting;
  const touch = window.matchMedia?.('(pointer: coarse)').matches ?? false;
  return touch ? text.screenReadyTouch : text.screenReady;
}

function drawPortalWarp(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  portalProgress: number,
): void {
  if (portalProgress <= 0) return;
  const p = Math.min(1, portalProgress);
  ctx.fillStyle = `rgba(56, 189, 248, ${p * 0.55})`;
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = `rgba(224, 242, 254, ${p * 0.85})`;
  ctx.lineWidth = 3 + p * 8;
  const inset = (1 - p) * 180;
  ctx.strokeRect(inset, inset * 0.55, w - inset * 2, h - inset * 1.1);
}

function drawBottomBarAndFx(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  elapsed: number,
  hovered: boolean,
  ready: boolean,
  portalProgress: number,
): void {
  const barY = h - 62;
  const highlighted = hovered || portalProgress > 0;
  ctx.fillStyle = hovered
    ? 'rgba(14, 165, 233, 0.24)'
    : 'rgba(15, 23, 42, 0.92)';
  ctx.fillRect(0, barY, w, 62);
  ctx.fillStyle = highlighted ? '#38bdf8' : '#1e3a5f';
  ctx.fillRect(0, barY, w, 2);

  ctx.font = '700 20px "PingFang SC", "Noto Sans SC", system-ui, sans-serif';
  ctx.fillStyle = ready || portalProgress > 0 ? '#f8fafc' : '#64748b';
  const label = statusPromptLabel(ready, portalProgress);
  const pulse = ready ? 0.76 + 0.24 * Math.sin(elapsed * 3.4) : 0.7;
  ctx.globalAlpha = highlighted ? 1 : pulse;
  const textW = ctx.measureText(label).width;
  ctx.fillText(label, (w - textW) * 0.5, barY + 38);
  ctx.globalAlpha = 1;

  ctx.fillStyle = 'rgba(255, 255, 255, 0.024)';
  for (let y = 0; y < h; y += 4) {
    ctx.fillRect(0, y, w, 1);
  }
  drawPortalWarp(ctx, w, h, portalProgress);
}

export function createCodeScreenTexture(): CodeScreenController {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 600;
  const ctx = canvas.getContext('2d');
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.minFilter = THREE.LinearFilter;
  texture.magFilter = THREE.LinearFilter;

  let lastDraw = -1;
  let lastHovered = false;
  let lastReady = false;

  const draw = (
    elapsed: number,
    hovered: boolean,
    ready: boolean,
    portalProgress: number,
  ) => {
    if (!ctx) return;
    const stateChanged = hovered !== lastHovered || ready !== lastReady;
    if (
      lastDraw >= 0 &&
      !stateChanged &&
      elapsed - lastDraw < 0.065 &&
      portalProgress === 0
    ) {
      return;
    }
    lastDraw = elapsed;
    lastHovered = hovered;
    lastReady = ready;
    drawEditorChrome(ctx, canvas.width, canvas.height, hovered);
    drawScrollingCode(ctx, canvas.width, canvas.height, elapsed);
    drawBottomBarAndFx(
      ctx,
      canvas.width,
      canvas.height,
      elapsed,
      hovered,
      ready,
      portalProgress,
    );
    texture.needsUpdate = true;
  };

  draw(0, false, false, 0);

  return {
    texture,
    update: draw,
    dispose: () => texture.dispose(),
  };
}

const SIDE_W = 480;
const SIDE_H = 760;
const HEATMAP_MAX_WEEKS = 26;
const HEATMAP_BAND_COLS = 13;

const HEAT_COLORS: Readonly<Record<HeatLevel, string>> = {
  0: '#111d31',
  1: '#0b4469',
  2: '#0284c7',
  3: '#38bdf8',
  4: '#bae6fd',
};

const FONT_MONO = '"SF Mono", "JetBrains Mono", ui-monospace, monospace';
const FONT_SANS = '"PingFang SC", "Noto Sans SC", system-ui, sans-serif';

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  const radius = Math.min(r, w * 0.5, h * 0.5);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function drawSideScreenBackdrop(ctx: CanvasRenderingContext2D): void {
  const bg = ctx.createLinearGradient(0, 0, 0, SIDE_H);
  bg.addColorStop(0, '#060b15');
  bg.addColorStop(1, '#0a1324');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, SIDE_W, SIDE_H);

  const glow = ctx.createRadialGradient(
    SIDE_W * 0.5,
    180,
    20,
    SIDE_W * 0.5,
    240,
    SIDE_W * 0.85,
  );
  glow.addColorStop(0, 'rgba(56, 189, 248, 0.12)');
  glow.addColorStop(0.6, 'rgba(14, 165, 233, 0.04)');
  glow.addColorStop(1, 'rgba(6, 11, 21, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, SIDE_W, SIDE_H);

  ctx.fillStyle = '#0c172a';
  ctx.fillRect(0, 0, SIDE_W, 44);
  ctx.fillStyle = '#1e3a5f';
  ctx.fillRect(0, 43, SIDE_W, 1);

  ctx.beginPath();
  ctx.arc(26, 22, 4.5, 0, Math.PI * 2);
  ctx.fillStyle = '#38bdf8';
  ctx.fill();

  ctx.font = `600 15px ${FONT_MONO}`;
  ctx.fillStyle = '#38bdf8';
  ctx.textAlign = 'left';
  ctx.fillText(text.telemetryTitle, 40, 27);

  ctx.font = `500 13px ${FONT_MONO}`;
  ctx.fillStyle = '#64748b';
  ctx.textAlign = 'right';
  ctx.fillText(text.telemetryBadge, SIDE_W - 22, 27);
  ctx.textAlign = 'left';
}

function drawSideCardFrame(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  accent: string,
): void {
  drawRoundedRect(ctx, x, y, w, h, 4);
  ctx.fillStyle = '#0a1425';
  ctx.fill();
  ctx.strokeStyle = '#1c314e';
  ctx.lineWidth = 1;
  ctx.stroke();

  ctx.fillStyle = accent;
  ctx.fillRect(x, y + 1, 4, h - 2);
}

function drawFollowersCard(
  ctx: CanvasRenderingContext2D,
  followers: XFollowers | null,
): void {
  drawSideCardFrame(ctx, 22, 56, 436, 122, '#38bdf8');

  ctx.font = `600 18px ${FONT_SANS}`;
  ctx.fillStyle = '#cbd5e1';
  ctx.textAlign = 'left';
  ctx.fillText(text.xLabel, 42, 85);

  ctx.font = `600 15px ${FONT_MONO}`;
  ctx.textAlign = 'right';
  if (followers) {
    ctx.fillStyle = '#38bdf8';
    ctx.fillText(`@${followers.handle}`, 438, 85);

    ctx.textAlign = 'left';
    ctx.save();
    ctx.shadowColor = 'rgba(56, 189, 248, 0.38)';
    ctx.shadowBlur = 14;
    ctx.font = `700 64px ${FONT_MONO}`;
    ctx.fillStyle = '#f8fafc';
    ctx.fillText(followers.followers.toLocaleString('en-US'), 42, 156);
    ctx.restore();

    ctx.font = `500 14px ${FONT_MONO}`;
    ctx.fillStyle = '#94a3b8';
    ctx.textAlign = 'right';
    ctx.fillText(`${text.xAsOfPrefix}${followers.asOf}`, 438, 154);
  } else {
    ctx.fillStyle = '#475569';
    ctx.fillText('--', 438, 85);

    ctx.textAlign = 'left';
    ctx.font = `700 48px ${FONT_MONO}`;
    ctx.fillStyle = '#475569';
    ctx.fillText('--', 42, 152);

    ctx.font = `500 16px ${FONT_SANS}`;
    ctx.fillStyle = '#94a3b8';
    ctx.textAlign = 'right';
    ctx.fillText(text.xEmpty, 438, 148);
  }
  ctx.textAlign = 'left';
}

function drawHeatLegend(
  ctx: CanvasRenderingContext2D,
  rightX: number,
  y: number,
): void {
  const levels: readonly HeatLevel[] = [0, 1, 2, 3, 4];
  const swatch = 12;
  const gap = 4;
  ctx.font = `500 13px ${FONT_SANS}`;
  const moreW = ctx.measureText(text.heatmapMore).width;
  const lessW = ctx.measureText(text.heatmapLess).width;
  const swatchesW = levels.length * swatch + (levels.length - 1) * gap;
  const startX = rightX - moreW - 6 - swatchesW - 6 - lessW;

  ctx.fillStyle = '#64748b';
  ctx.fillText(text.heatmapLess, startX, y);

  let sx = startX + lessW + 6;
  for (const level of levels) {
    drawRoundedRect(ctx, sx, y - 10, swatch, swatch, 2);
    ctx.fillStyle = HEAT_COLORS[level];
    ctx.fill();
    if (level === 0) {
      ctx.strokeStyle = '#1c2f4a';
      ctx.lineWidth = 1;
      ctx.stroke();
    }
    sx += swatch + gap;
  }

  ctx.fillStyle = '#64748b';
  ctx.fillText(text.heatmapMore, rightX - moreW, y);
}

function drawHeatCell(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  cell: number,
  count: number | null,
  peak: number,
): void {
  drawRoundedRect(ctx, x, y, cell, cell, 2.5);
  if (count === null) {
    ctx.fillStyle = '#08101e';
    ctx.fill();
    return;
  }
  const level = heatLevel(count, peak);
  if (level >= 3) {
    ctx.save();
    ctx.shadowColor =
      level === 4 ? 'rgba(56, 189, 248, 0.55)' : 'rgba(56, 189, 248, 0.28)';
    ctx.shadowBlur = level === 4 ? 8 : 4;
    ctx.fillStyle = HEAT_COLORS[level];
    ctx.fill();
    ctx.restore();
    return;
  }
  ctx.fillStyle = HEAT_COLORS[level];
  ctx.fill();
  if (level === 0) {
    ctx.strokeStyle = '#1c2f4a';
    ctx.lineWidth = 1;
    ctx.stroke();
  }
}

function drawWeekdayAxis(
  ctx: CanvasRenderingContext2D,
  gridX: number,
  gridY: number,
  pitch: number,
): void {
  const weekdayMarkers: readonly [number, string][] = [
    [0, text.weekdaySun],
    [3, text.weekdayWed],
    [6, text.weekdaySat],
  ];
  ctx.font = `500 13px ${FONT_SANS}`;
  ctx.fillStyle = '#64748b';
  ctx.textAlign = 'right';
  for (const [row, label] of weekdayMarkers) {
    ctx.fillText(label, gridX - 12, gridY + row * pitch + 15);
  }
  ctx.textAlign = 'left';
}

function drawHeatmapBand(
  ctx: CanvasRenderingContext2D,
  weeks: readonly ContributionWeek[],
  peak: number,
  topY: number,
): void {
  const cell = 22;
  const pitch = cell + 5;
  const gridX = 88;

  const range = weekRangeLabel(weeks);
  if (range) {
    ctx.font = `500 13px ${FONT_MONO}`;
    ctx.fillStyle = '#94a3b8';
    ctx.fillText(range, gridX, topY);
  }

  const gridY = topY + 10;
  drawWeekdayAxis(ctx, gridX, gridY, pitch);

  weeks.forEach((week, col) => {
    const x = gridX + col * pitch;
    week.slots.forEach((slot, row) => {
      drawHeatCell(
        ctx,
        x,
        gridY + row * pitch,
        cell,
        slot.day?.count ?? null,
        peak,
      );
    });
  });
}

function drawEmptyHeatmapState(ctx: CanvasRenderingContext2D): void {
  const cell = 22;
  const pitch = cell + 5;
  const gridX = 88;
  const bandTops = [318, 536];

  for (const gridY of bandTops) {
    for (let col = 0; col < HEATMAP_BAND_COLS; col++) {
      const x = gridX + col * pitch;
      for (let row = 0; row < 7; row++) {
        const y = gridY + row * pitch;
        drawRoundedRect(ctx, x, y, cell, cell, 2.5);
        ctx.fillStyle = '#0c1628';
        ctx.fill();
      }
    }
  }

  drawRoundedRect(ctx, 114, 484, 252, 60, 4);
  ctx.fillStyle = 'rgba(7, 12, 23, 0.92)';
  ctx.fill();
  ctx.strokeStyle = '#1e3a5f';
  ctx.lineWidth = 1;
  ctx.stroke();

  ctx.font = `600 18px ${FONT_SANS}`;
  ctx.fillStyle = '#cbd5e1';
  ctx.textAlign = 'center';
  ctx.fillText(text.githubEmpty, SIDE_W * 0.5, 520);
  ctx.textAlign = 'left';
}

function drawContributionsCard(
  ctx: CanvasRenderingContext2D,
  contributions: Contributions | null,
): void {
  drawSideCardFrame(ctx, 22, 192, 436, 552, '#0ea5e9');

  ctx.font = `600 18px ${FONT_SANS}`;
  ctx.fillStyle = '#cbd5e1';
  ctx.textAlign = 'left';
  ctx.fillText(text.githubLabel, 42, 222);

  ctx.font = `500 14px ${FONT_SANS}`;
  ctx.fillStyle = '#94a3b8';
  ctx.textAlign = 'right';
  ctx.fillText(text.githubWindow, 438, 222);
  ctx.textAlign = 'left';

  const weeks =
    contributions && contributions.days.length > 0
      ? recentContributionWeeks(contributions.days, HEATMAP_MAX_WEEKS)
      : [];

  if (contributions && weeks.length > 0) {
    const totalText = contributions.total.toLocaleString('en-US');
    ctx.font = `700 42px ${FONT_MONO}`;
    ctx.fillStyle = '#f8fafc';
    ctx.fillText(totalText, 42, 272);
    const totalW = ctx.measureText(totalText).width;

    ctx.font = `500 15px ${FONT_SANS}`;
    ctx.fillStyle = '#94a3b8';
    ctx.fillText(text.githubTotalUnit, 42 + totalW + 8, 270);

    drawHeatLegend(ctx, 438, 266);
  } else {
    ctx.font = `700 38px ${FONT_MONO}`;
    ctx.fillStyle = '#475569';
    ctx.fillText('--', 42, 272);
  }

  ctx.fillStyle = '#16263d';
  ctx.fillRect(42, 286, 396, 1);

  if (weeks.length === 0) {
    drawEmptyHeatmapState(ctx);
    return;
  }

  const peak = maxCountInWeeks(weeks);
  if (weeks.length <= HEATMAP_BAND_COLS) {
    drawHeatmapBand(ctx, weeks, peak, 312);
    return;
  }
  const split = Math.ceil(weeks.length / 2);
  drawHeatmapBand(ctx, weeks.slice(0, split), peak, 308);
  drawHeatmapBand(ctx, weeks.slice(split), peak, 526);
}

export function createSideScreenTexture(
  telemetry?: StudioTelemetry,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = SIDE_W;
  canvas.height = SIDE_H;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    drawSideScreenBackdrop(ctx);
    drawFollowersCard(ctx, telemetry?.xFollowers ?? null);
    drawContributionsCard(ctx, telemetry?.contributions ?? null);

    ctx.fillStyle = 'rgba(255, 255, 255, 0.018)';
    for (let y = 0; y < SIDE_H; y += 4) {
      ctx.fillRect(0, y, SIDE_W, 1);
    }
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  texture.needsUpdate = true;
  return texture;
}

export function createDeskWoodTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#1d1815';
    ctx.fillRect(0, 0, 512, 512);

    // Subtle smoked walnut wood grain lines
    for (let i = 0; i < 180; i++) {
      const y = (i / 180) * 512;
      const shade = 22 + Math.floor(Math.sin(i * 0.43) * 8 + (i % 7));
      ctx.strokeStyle = `rgba(${shade + 12}, ${shade + 6}, ${shade}, 0.42)`;
      ctx.lineWidth = 1.5 + (i % 3);
      ctx.beginPath();
      ctx.moveTo(0, y);
      for (let x = 0; x <= 512; x += 64) {
        const wave = Math.sin(x * 0.015 + i * 0.19) * 3.5;
        ctx.lineTo(x, y + wave);
      }
      ctx.stroke();
    }
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(2, 1.2);
  texture.needsUpdate = true;
  return texture;
}

export function createBeamFadeTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, 64, 256);
    const grad = ctx.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0, '#ffffff');
    grad.addColorStop(0.32, '#666666');
    grad.addColorStop(0.72, '#141414');
    grad.addColorStop(0.95, '#000000');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 64, 256);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.needsUpdate = true;
  return texture;
}

export function createNightSkyTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createLinearGradient(0, 0, 0, 512);
    grad.addColorStop(0, '#040915');
    grad.addColorStop(0.55, '#0b1830');
    grad.addColorStop(0.85, '#13284a');
    grad.addColorStop(1, '#0c1a33');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 512);

    // Subtle distant horizon glow
    const moonGlow = ctx.createRadialGradient(180, 140, 12, 180, 140, 220);
    moonGlow.addColorStop(0, 'rgba(96, 165, 250, 0.24)');
    moonGlow.addColorStop(1, 'rgba(96, 165, 250, 0)');
    ctx.fillStyle = moonGlow;
    ctx.fillRect(0, 0, 512, 512);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}
