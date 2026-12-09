/**
 * 依赖输入：浏览器 Canvas2D 上下文、当前滚动时间与工作室副屏遥测数据（GitHub 贡献日历与 X 粉丝数）。
 * 目标输出：程序化生成的副屏遥测贴图、深色胡桃木桌面纹理、夜空与柔光贴图。
 * 任务边界：纯本地 CanvasTexture 生成与更新，不发起任何外部网络请求。
 */
import * as THREE from 'three';
import {
  type ContributionWeek,
  type HeatLevel,
  heatLevel,
  maxCountInWeeks,
  RECENT_HEAT_WEEKS,
  recentContributionWeeks,
  weekRangeLabel,
} from '#/lib/contributions.ts';
import type { Contributions } from '#/lib/github-data.ts';
import type { XFollowers } from '#/lib/social.ts';
import {
  type SideScreenLayoutSpec,
  sideScreenLayout,
} from './screen-layout.ts';
import { text } from './text.ts';

export type StudioTelemetry = {
  readonly contributions: Contributions | null;
  readonly xFollowers: XFollowers | null;
};

export type SideScreenOptions = {
  /** 窄屏/手机端启用放大字号与精简单段布局，提升 390×844 可读性。 */
  readonly compact?: boolean;
};

const SIDE_W = 480;
const SIDE_H = 760;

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

function drawSideScreenBackdrop(
  ctx: CanvasRenderingContext2D,
  layout: SideScreenLayoutSpec,
): void {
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
  ctx.fillRect(0, 0, SIDE_W, layout.headerHeight);
  ctx.fillStyle = '#1e3a5f';
  ctx.fillRect(0, layout.headerHeight - 1, SIDE_W, 1);

  const midY = layout.headerHeight * 0.5;
  ctx.beginPath();
  ctx.arc(26, midY, layout.compact ? 6 : 4.5, 0, Math.PI * 2);
  ctx.fillStyle = '#38bdf8';
  ctx.fill();

  ctx.font = `700 ${layout.titleSize}px ${FONT_MONO}`;
  ctx.fillStyle = '#38bdf8';
  ctx.textAlign = 'left';
  ctx.fillText(
    text.telemetryTitle,
    42,
    midY + Math.round(layout.titleSize * 0.35),
  );

  if (layout.showHeaderBadge) {
    ctx.font = `500 13px ${FONT_MONO}`;
    ctx.fillStyle = '#64748b';
    ctx.textAlign = 'right';
    ctx.fillText(text.telemetryBadge, SIDE_W - 22, midY + 5);
    ctx.textAlign = 'left';
  }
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

function drawFollowersValue(
  ctx: CanvasRenderingContext2D,
  followers: XFollowers,
  layout: SideScreenLayoutSpec,
  top: number,
  labelY: number,
): void {
  ctx.fillStyle = '#7dd3fc';
  ctx.fillText(`@${followers.handle}`, 438, labelY);

  ctx.textAlign = 'left';
  ctx.save();
  ctx.shadowColor = 'rgba(56, 189, 248, 0.38)';
  ctx.shadowBlur = 14;
  ctx.font = `700 ${layout.followersCountSize}px ${FONT_MONO}`;
  ctx.fillStyle = '#f8fafc';
  const countY = top + (layout.compact ? 122 : 100);
  ctx.fillText(followers.followers.toLocaleString('en-US'), 42, countY);
  ctx.restore();

  ctx.font = `600 ${layout.dateSize}px ${FONT_MONO}`;
  ctx.fillStyle = layout.compact ? '#cbd5e1' : '#94a3b8';
  ctx.textAlign = layout.compact ? 'left' : 'right';
  const dateX = layout.compact ? 42 : 438;
  const dateY = top + (layout.compact ? 172 : 98);
  ctx.fillText(`${text.xAsOfPrefix}${followers.asOf}`, dateX, dateY);
}

function drawFollowersEmpty(
  ctx: CanvasRenderingContext2D,
  layout: SideScreenLayoutSpec,
  top: number,
  labelY: number,
): void {
  ctx.fillStyle = '#475569';
  ctx.fillText('--', 438, labelY);

  ctx.textAlign = 'left';
  ctx.font = `700 ${layout.compact ? 60 : 48}px ${FONT_MONO}`;
  ctx.fillStyle = '#475569';
  ctx.fillText('--', 42, top + (layout.compact ? 118 : 96));

  ctx.font = `600 ${layout.dateSize}px ${FONT_SANS}`;
  ctx.fillStyle = '#cbd5e1';
  ctx.textAlign = layout.compact ? 'left' : 'right';
  ctx.fillText(
    text.xEmpty,
    layout.compact ? 42 : 438,
    top + (layout.compact ? 170 : 92),
  );
}

function drawFollowersCard(
  ctx: CanvasRenderingContext2D,
  followers: XFollowers | null,
  layout: SideScreenLayoutSpec,
): void {
  const top = layout.followersCardY;
  drawSideCardFrame(ctx, 22, top, 436, layout.followersCardH, '#38bdf8');

  const labelY = top + (layout.compact ? 36 : 29);
  ctx.font = `700 ${layout.cardLabelSize}px ${FONT_SANS}`;
  ctx.fillStyle = '#cbd5e1';
  ctx.textAlign = 'left';
  ctx.fillText(text.xLabel, 42, labelY);

  ctx.font = `700 ${layout.handleSize}px ${FONT_MONO}`;
  ctx.textAlign = 'right';
  if (followers) {
    drawFollowersValue(ctx, followers, layout, top, labelY);
  } else {
    drawFollowersEmpty(ctx, layout, top, labelY);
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
  layout: SideScreenLayoutSpec,
): void {
  const weekdayMarkers: readonly [number, string][] = [
    [0, text.weekdaySun],
    [3, text.weekdayWed],
    [6, text.weekdaySat],
  ];
  ctx.font = `700 ${layout.weekdaySize}px ${FONT_SANS}`;
  ctx.fillStyle = layout.compact ? '#e2e8f0' : '#94a3b8';
  ctx.textAlign = 'right';
  const baselineOffset = Math.round(
    (layout.cellSize + layout.weekdaySize) * 0.44,
  );
  for (const [row, label] of weekdayMarkers) {
    ctx.fillText(label, gridX - 12, gridY + row * pitch + baselineOffset);
  }
  ctx.textAlign = 'left';
}

function drawHeatmapBand(
  ctx: CanvasRenderingContext2D,
  weeks: readonly ContributionWeek[],
  peak: number,
  topY: number,
  layout: SideScreenLayoutSpec,
): void {
  const cell = layout.cellSize;
  const pitch = cell + layout.cellGap;
  const gridX = layout.gridX;

  const range = weekRangeLabel(weeks);
  if (range) {
    ctx.font = `700 ${layout.rangeSize}px ${FONT_MONO}`;
    ctx.fillStyle = layout.compact ? '#e2e8f0' : '#cbd5e1';
    ctx.fillText(range, gridX, topY);
  }

  const gridY = topY + (layout.compact ? 18 : 10);
  drawWeekdayAxis(ctx, gridX, gridY, pitch, layout);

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

function drawEmptyHeatmapState(
  ctx: CanvasRenderingContext2D,
  layout: SideScreenLayoutSpec,
): void {
  const cell = layout.cellSize;
  const pitch = cell + layout.cellGap;
  const gridX = layout.gridX;
  const bandTops = layout.compact ? [464] : [318, 536];

  for (const gridY of bandTops) {
    for (let col = 0; col < layout.heatmapCols; col++) {
      const x = gridX + col * pitch;
      for (let row = 0; row < 7; row++) {
        const y = gridY + row * pitch;
        drawRoundedRect(ctx, x, y, cell, cell, 2.5);
        ctx.fillStyle = '#0c1628';
        ctx.fill();
      }
    }
  }

  const badgeY = layout.compact ? 544 : 484;
  drawRoundedRect(ctx, 104, badgeY, 272, 64, 4);
  ctx.fillStyle = 'rgba(7, 12, 23, 0.92)';
  ctx.fill();
  ctx.strokeStyle = '#1e3a5f';
  ctx.lineWidth = 1;
  ctx.stroke();

  ctx.font = `700 ${layout.compact ? 24 : 18}px ${FONT_SANS}`;
  ctx.fillStyle = '#e2e8f0';
  ctx.textAlign = 'center';
  ctx.fillText(text.githubEmpty, SIDE_W * 0.5, badgeY + 40);
  ctx.textAlign = 'left';
}

function drawContributionsSummary(
  ctx: CanvasRenderingContext2D,
  contributions: Contributions | null,
  hasWeeks: boolean,
  layout: SideScreenLayoutSpec,
  totalY: number,
): void {
  if (!contributions || !hasWeeks) {
    ctx.font = `700 ${layout.compact ? 50 : 38}px ${FONT_MONO}`;
    ctx.fillStyle = '#475569';
    ctx.fillText('--', 42, totalY);
    return;
  }
  const totalText = contributions.total.toLocaleString('en-US');
  ctx.font = `700 ${layout.contribTotalSize}px ${FONT_MONO}`;
  ctx.fillStyle = '#f8fafc';
  ctx.fillText(totalText, 42, totalY);
  const totalW = ctx.measureText(totalText).width;

  ctx.font = `600 ${layout.contribUnitSize}px ${FONT_SANS}`;
  ctx.fillStyle = layout.compact ? '#cbd5e1' : '#94a3b8';
  ctx.fillText(text.githubTotalUnit, 42 + totalW + 10, totalY - 2);

  if (layout.showLegend) {
    drawHeatLegend(ctx, 438, totalY - 6);
  }
}

function drawContributionsHeatmap(
  ctx: CanvasRenderingContext2D,
  weeks: readonly ContributionWeek[],
  layout: SideScreenLayoutSpec,
  dividerY: number,
): void {
  if (weeks.length === 0) {
    drawEmptyHeatmapState(ctx, layout);
    return;
  }
  const peak = maxCountInWeeks(weeks);
  if (layout.heatmapBands === 1 || weeks.length <= layout.heatmapCols) {
    const bandTop = layout.compact ? dividerY + 42 : 312;
    drawHeatmapBand(ctx, weeks, peak, bandTop, layout);
    return;
  }
  const split = Math.ceil(weeks.length / 2);
  drawHeatmapBand(ctx, weeks.slice(0, split), peak, 308, layout);
  drawHeatmapBand(ctx, weeks.slice(split), peak, 526, layout);
}

function drawContributionsCard(
  ctx: CanvasRenderingContext2D,
  contributions: Contributions | null,
  layout: SideScreenLayoutSpec,
): void {
  const top = layout.contribCardY;
  drawSideCardFrame(ctx, 22, top, 436, layout.contribCardH, '#0ea5e9');

  const labelY = top + (layout.compact ? 38 : 30);
  ctx.font = `700 ${layout.cardLabelSize}px ${FONT_SANS}`;
  ctx.fillStyle = '#cbd5e1';
  ctx.textAlign = 'left';
  ctx.fillText(text.githubLabel, 42, labelY);

  if (layout.showWindowLabel) {
    ctx.font = `500 14px ${FONT_SANS}`;
    ctx.fillStyle = '#94a3b8';
    ctx.textAlign = 'right';
    ctx.fillText(text.githubWindow, 438, labelY);
    ctx.textAlign = 'left';
  }

  const totalWeeks =
    layout.heatmapBands === 1 ? layout.heatmapCols : RECENT_HEAT_WEEKS;
  const weeks =
    contributions && contributions.days.length > 0
      ? recentContributionWeeks(contributions.days, totalWeeks)
      : [];

  const totalY = top + (layout.compact ? 104 : 80);
  drawContributionsSummary(
    ctx,
    contributions,
    weeks.length > 0,
    layout,
    totalY,
  );

  const dividerY = top + (layout.compact ? 124 : 94);
  ctx.fillStyle = '#16263d';
  ctx.fillRect(42, dividerY, 396, 1);

  drawContributionsHeatmap(ctx, weeks, layout, dividerY);
}

export function createSideScreenTexture(
  telemetry: StudioTelemetry,
  options?: SideScreenOptions,
): THREE.CanvasTexture {
  const layout = sideScreenLayout(Boolean(options?.compact));
  const canvas = document.createElement('canvas');
  canvas.width = SIDE_W;
  canvas.height = SIDE_H;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    drawSideScreenBackdrop(ctx, layout);
    drawFollowersCard(ctx, telemetry.xFollowers, layout);
    drawContributionsCard(ctx, telemetry.contributions, layout);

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
