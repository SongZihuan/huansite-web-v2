/**
 * 依赖输入：业务条目、天色光照参数、GitHub 贡献数据、项目清单展示名与同目录文案。
 * 目标输出：办公室场景与首页委托信所需的纯本地 CanvasTexture（橡木地板、360° 无缝天色与城市天际线、
 *   悬浮底板柔影、公司灯牌、业务屏幕、即将开张桌牌、项目电脑屏、GitHub 墙屏、白板、委托信信封与全息扫描条纹）。
 * 任务边界：环绕天空贴图最大 2048×512（低档 1024×512），其余纹理不超过 1024px。公司灯牌头像只读本站 `/brand/logo-256.png`，不请求外站。调用方负责 dispose。
 */
import * as THREE from 'three';
import type { Business } from '#/lib/businesses.ts';
import {
  type HeatLevel,
  heatLevel,
  maxCountInWeeks,
  RECENT_HEAT_WEEKS,
  recentContributionWeeks,
} from '#/lib/contributions.ts';
import type { Contributions } from '#/lib/github-data.ts';
import { projectsScreenLabels } from '#/lib/projects.ts';
import type { OfficeLightingSpec } from '#/lib/story-time.ts';
import { text } from './text.ts';

const FONT_SANS =
  '"PingFang SC", "Hiragino Sans GB", "Noto Sans SC", "Noto Sans CJK SC", "Source Han Sans SC", "Microsoft YaHei", "WenQuanYi Micro Hei", "Droid Sans Fallback", sans-serif';
const FONT_MONO = '"SF Mono", "JetBrains Mono", ui-monospace, monospace';

function makeCanvas(
  w: number,
  h: number,
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (ctx) draw(ctx, w, h);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.minFilter = THREE.LinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  return texture;
}

function seeded(n: number): number {
  const v = Math.sin(n * 78.233 + 11.7) * 43758.5453;
  return v - Math.floor(v);
}

/** 明亮现代橡木地板纹理。 */
export function createOakFloorTexture(): THREE.CanvasTexture {
  const tex = makeCanvas(512, 512, (ctx, w, h) => {
    ctx.fillStyle = '#ead7b4';
    ctx.fillRect(0, 0, w, h);
    const planks = 12;
    const ph = h / planks;
    for (let i = 0; i < planks; i++) {
      const y = i * ph;
      const tint =
        i % 2 === 0 ? 'rgba(255,255,255,0.14)' : 'rgba(166,118,58,0.11)';
      ctx.fillStyle = tint;
      ctx.fillRect(0, y, w, ph);
      // 细微木纹线条
      ctx.strokeStyle = 'rgba(145, 102, 48, 0.08)';
      ctx.lineWidth = 1;
      for (let g = 1; g <= 3; g++) {
        ctx.beginPath();
        ctx.moveTo(0, y + (ph * g) / 4);
        ctx.lineTo(w, y + (ph * g) / 4 + Math.sin(i + g) * 2);
        ctx.stroke();
      }
      // 拼接缝
      ctx.fillStyle = 'rgba(128, 86, 36, 0.22)';
      ctx.fillRect(0, y, w, 1.3);
      const seamX = ((i * 157) % (w - 40)) + 20;
      ctx.fillRect(seamX, y, 1.2, ph);
    }
  });
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(5, 3.6);
  return tex;
}

function drawSkyStars(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  opacity: number,
): void {
  if (opacity <= 0.02) return;
  const count = Math.round((w / 1024) * 76);
  for (let i = 0; i < count; i++) {
    const x = seeded(i * 3 + 1) * w;
    const y = (0.04 + seeded(i * 5 + 2) * 0.4) * h;
    const r = 0.8 + seeded(i * 7 + 3) * 1.4;
    ctx.fillStyle = `rgba(235, 244, 255, ${(opacity * (0.45 + seeded(i) * 0.55)).toFixed(2)})`;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawWrappedRect(
  ctx: CanvasRenderingContext2D,
  w: number,
  x: number,
  y: number,
  rw: number,
  rh: number,
): void {
  ctx.fillRect(x, y, rw, rh);
  if (x + rw > w) {
    ctx.fillRect(x - w, y, rw, rh);
  }
  if (x < 0) {
    ctx.fillRect(x + w, y, rw, rh);
  }
}

function drawSkylineLayer(
  ctx: CanvasRenderingContext2D,
  w: number,
  horizonY: number,
  baseExtend: number,
  color: string,
  count: number,
  heightMin: number,
  heightMax: number,
  seedOffset: number,
  windowGlow: number,
): void {
  const step = w / count;
  for (let i = 0; i < count; i++) {
    const bw = step * (0.66 + seeded(i + seedOffset) * 0.6);
    const bh =
      heightMin + seeded(i * 2 + seedOffset + 7) * (heightMax - heightMin);
    const bx = i * step;
    const by = horizonY - bh;
    ctx.fillStyle = color;
    drawWrappedRect(ctx, w, bx, by, bw, bh + baseExtend);
    if (windowGlow > 0.06) {
      drawBuildingWindows(ctx, w, bx, by, bw, bh, i + seedOffset, windowGlow);
    }
  }
}

function drawBuildingWindows(
  ctx: CanvasRenderingContext2D,
  canvasW: number,
  bx: number,
  by: number,
  bw: number,
  bh: number,
  seed: number,
  glow: number,
): void {
  const palette = ['#ffe39c', '#7dd3fc', '#ffb3a7', '#e2e8f0'];
  const cols = Math.max(1, Math.floor((bw - 8) / 9));
  const rows = Math.max(2, Math.floor((bh - 12) / 11));
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const k = seeded(seed * 31 + r * 13 + c * 7);
      if (k < 0.6) continue;
      const tone = palette[Math.floor(k * 10) % palette.length] ?? '#ffe39c';
      ctx.fillStyle = tone;
      ctx.globalAlpha = glow * (0.45 + (k - 0.6) * 1.25);
      drawWrappedRect(ctx, canvasW, bx + 4 + c * 9, by + 6 + r * 11, 4.5, 6);
    }
  }
  ctx.globalAlpha = 1;
}

/** 360° 左右无缝环绕天色与远景城市天际线贴图（供剖面模型外围球面使用）。 */
export function createSkyPanoramaTexture(
  lighting: OfficeLightingSpec,
  compact = false,
): THREE.CanvasTexture {
  const texW = compact ? 1024 : 2048;
  const texH = 512;
  const tex = makeCanvas(texW, texH, (ctx, w, h) => {
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, lighting.skyTop);
    grad.addColorStop(0.28, lighting.skyMid);
    grad.addColorStop(0.51, lighting.skyBottom);
    grad.addColorStop(0.58, lighting.skylineFar);
    grad.addColorStop(0.76, lighting.skylineNear);
    grad.addColorStop(1, lighting.skyTop);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    drawSkyStars(ctx, w, h, lighting.starOpacity);

    const horizonY = h * 0.56;
    drawSkylineLayer(
      ctx,
      w,
      horizonY,
      h * 0.14,
      lighting.skylineFar,
      compact ? 36 : 56,
      h * 0.055,
      h * 0.17,
      11,
      lighting.windowGlow * 0.42,
    );
    drawSkylineLayer(
      ctx,
      w,
      horizonY + 8,
      h * 0.18,
      lighting.skylineNear,
      compact ? 26 : 42,
      h * 0.04,
      h * 0.125,
      73,
      lighting.windowGlow * 0.9,
    );

    // 地平线下方柔和暗角，让悬浮模型下方呈现深邃夜空/大气层。
    const lowerGrad = ctx.createLinearGradient(0, horizonY + 12, 0, h);
    lowerGrad.addColorStop(0, 'rgba(6, 12, 28, 0)');
    lowerGrad.addColorStop(0.45, 'rgba(6, 12, 28, 0.35)');
    lowerGrad.addColorStop(1, 'rgba(4, 8, 20, 0.72)');
    ctx.fillStyle = lowerGrad;
    ctx.fillRect(0, horizonY + 12, w, h - (horizonY + 12));
  });
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}

/** 悬浮剖面底板下方的柔和径向渐变假阴影贴图。 */
export function createFloatingShadowTexture(): THREE.CanvasTexture {
  return makeCanvas(256, 256, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    const cx = w * 0.5;
    const cy = h * 0.5;
    const grad = ctx.createRadialGradient(cx, cy, w * 0.06, cx, cy, w * 0.5);
    grad.addColorStop(0, 'rgba(2, 6, 16, 0.62)');
    grad.addColorStop(0.42, 'rgba(2, 6, 16, 0.38)');
    grad.addColorStop(0.72, 'rgba(2, 6, 16, 0.12)');
    grad.addColorStop(1, 'rgba(2, 6, 16, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
  });
}

const SIGN_BRAND_LEFT = 44;
const SIGN_BRAND_MAX_WIDTH = 720;
const SIGN_BRAND_BAND_TOP = 28;
const SIGN_BRAND_BAND_HEIGHT = 160;
const SIGN_BRAND_MAX_SIZE = 112;
const SIGN_BRAND_MIN_SIZE = 48;

/** 招牌主字按可用宽度缩小，避免中文被右侧色块或画布裁切。 */
function drawSignBrand(ctx: CanvasRenderingContext2D): void {
  const label = text.officeSignBrand;
  let size = SIGN_BRAND_MAX_SIZE;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.font = `800 ${size}px ${FONT_SANS}`;
  while (
    size > SIGN_BRAND_MIN_SIZE &&
    ctx.measureText(label).width > SIGN_BRAND_MAX_WIDTH
  ) {
    size -= 2;
    ctx.font = `800 ${size}px ${FONT_SANS}`;
  }
  const y = SIGN_BRAND_BAND_TOP + (SIGN_BRAND_BAND_HEIGHT - size) / 2;
  ctx.fillStyle = '#ffffff';
  ctx.fillText(label, SIGN_BRAND_LEFT, y);
}

const SIGN_LOGO_SRC = '/brand/logo-256.png';
const SIGN_MARK_X = 790;
const SIGN_MARK_Y = 62;
const SIGN_MARK_W = 128;
const SIGN_MARK_H = 108;

function drawSignMark(ctx: CanvasRenderingContext2D): void {
  ctx.fillStyle = '#ffc233';
  ctx.fillRect(SIGN_MARK_X, SIGN_MARK_Y, SIGN_MARK_W, SIGN_MARK_H);
  ctx.fillStyle = '#12b5a6';
  ctx.fillRect(SIGN_MARK_X, 178, SIGN_MARK_W, 22);
}

function drawSignPortrait(
  ctx: CanvasRenderingContext2D,
  image: CanvasImageSource,
): void {
  const size = Math.min(SIGN_MARK_W, SIGN_MARK_H);
  const x = SIGN_MARK_X + (SIGN_MARK_W - size) / 2;
  const y = SIGN_MARK_Y + (SIGN_MARK_H - size) / 2;
  ctx.clearRect(SIGN_MARK_X, SIGN_MARK_Y, SIGN_MARK_W, SIGN_MARK_H);
  ctx.save();
  ctx.beginPath();
  ctx.arc(x + size / 2, y + size / 2, size / 2, 0, Math.PI * 2);
  ctx.clip();
  ctx.drawImage(image, x, y, size, size);
  ctx.restore();
}

/**
 * 办公室悬挂公司标识牌贴图。头像加载失败时保留右侧黄色方块。
 * 头像画上画布后调用 onPortrait，供按需渲染再请求一帧。
 */
export function createCompanySignTexture(
  onPortrait?: () => void,
): THREE.CanvasTexture {
  const texture = makeCanvas(1024, 280, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    drawSignBrand(ctx);
    ctx.textBaseline = 'alphabetic';
    drawSignMark(ctx);
    ctx.fillStyle = '#94a3b8';
    ctx.font = `600 32px ${FONT_MONO}`;
    ctx.fillText(text.officeSignSub, 48, 220);
  });
  const canvas = texture.image;
  if (!(canvas instanceof HTMLCanvasElement)) return texture;
  const image = new Image();
  let dropped = false;
  const paint = () => {
    if (dropped) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    drawSignPortrait(ctx, image);
    texture.needsUpdate = true;
    onPortrait?.();
  };
  image.addEventListener('load', paint);
  const dispose = texture.dispose.bind(texture);
  texture.dispose = () => {
    dropped = true;
    image.removeEventListener('load', paint);
    dispose();
  };
  image.src = SIGN_LOGO_SRC;
  return texture;
}

/** 业务工位显示器画面贴图（明亮活泼科技仪表盘风格）。 */
export function createBusinessDeskScreenTexture(
  business: Business,
  accent: string,
): THREE.CanvasTexture {
  return makeCanvas(512, 320, (ctx, w, h) => {
    const grad = ctx.createLinearGradient(0, 0, w, h);
    grad.addColorStop(0, '#0f1c30');
    grad.addColorStop(1, '#182b47');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // 顶部色彩条
    ctx.fillStyle = accent;
    ctx.fillRect(0, 0, w, 10);

    // 标题与角色
    ctx.fillStyle = '#f8fafc';
    ctx.font = `700 28px ${FONT_SANS}`;
    ctx.fillText(business.name, 26, 62);
    ctx.fillStyle = accent;
    ctx.font = `600 16px ${FONT_MONO}`;
    ctx.fillText(business.role.toUpperCase(), 26, 92);

    // 左侧数据卡片
    for (let i = 0; i < 3; i++) {
      const y = 114 + i * 54;
      ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
      ctx.fillRect(26, y, 168, 42);
      ctx.fillStyle = accent;
      ctx.fillRect(26, y, 5, 42);
      ctx.fillStyle = 'rgba(248, 250, 252, 0.72)';
      ctx.fillRect(42, y + 14, 72 + ((i * 23) % 50), 10);
    }

    // 右侧柱状/折线图装饰
    ctx.fillStyle = 'rgba(255, 255, 255, 0.06)';
    ctx.fillRect(214, 114, 272, 150);
    for (let i = 0; i < 9; i++) {
      const bh = 28 + ((i * 37 + business.id.length * 19) % 102);
      ctx.fillStyle = i % 3 === 0 ? accent : 'rgba(148, 197, 255, 0.55)';
      ctx.fillRect(230 + i * 27, 248 - bh, 17, bh);
    }

    // 底部网址
    ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
    ctx.font = `500 14px ${FONT_MONO}`;
    ctx.fillText(business.url.replace(/^https?:\/\//, ''), 26, 296);
  });
}

/** 空工位「即将开张」桌牌贴图。 */
export function createComingSoonTexture(accent: string): THREE.CanvasTexture {
  return makeCanvas(384, 220, (ctx, w, h) => {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = accent;
    ctx.fillRect(0, 0, w, 20);
    ctx.fillRect(0, h - 10, w, 10);

    ctx.fillStyle = '#1e293b';
    ctx.font = `800 54px ${FONT_SANS}`;
    ctx.textAlign = 'center';
    ctx.fillText(text.comingSoonTitle, w * 0.5, 116);

    ctx.fillStyle = accent;
    ctx.font = `700 22px ${FONT_MONO}`;
    ctx.fillText(text.comingSoonSub, w * 0.5, 168);
  });
}

/** 前台旁项目电脑 Finder 预览屏贴图。条目来自同步后的项目清单，清单为空时只画窗口框。 */
export function createProjectsScreenTexture(
  rows: readonly string[] = projectsScreenLabels(),
): THREE.CanvasTexture {
  return makeCanvas(512, 320, (ctx, w, h) => {
    const grad = ctx.createLinearGradient(0, 0, w, h);
    grad.addColorStop(0, '#1d3c8c');
    grad.addColorStop(1, '#583fc7');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // 访达窗口标题栏
    ctx.fillStyle = 'rgba(10, 18, 36, 0.72)';
    ctx.fillRect(22, 20, w - 44, h - 40);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.1)';
    ctx.fillRect(22, 20, w - 44, 34);

    const dots = ['#ff6b5a', '#ffc233', '#12b5a6'];
    dots.forEach((c, i) => {
      ctx.fillStyle = c;
      ctx.beginPath();
      ctx.arc(44 + i * 18, 37, 5, 0, Math.PI * 2);
      ctx.fill();
    });

    ctx.fillStyle = '#ffffff';
    ctx.font = `700 18px ${FONT_MONO}`;
    ctx.fillText(text.projectsScreenTitle, 112, 43);

    ctx.fillStyle = '#93c5fd';
    ctx.font = `600 14px ${FONT_SANS}`;
    ctx.fillText(text.projectsScreenSub, w - 140, 43);

    // 文件行
    rows.forEach((row, idx) => {
      const y = 78 + idx * 50;
      ctx.fillStyle =
        idx === 0 ? 'rgba(56, 189, 248, 0.28)' : 'rgba(255, 255, 255, 0.06)';
      ctx.fillRect(42, y, w - 84, 38);
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(54, y + 10, 18, 16);
      ctx.fillStyle = '#f8fafc';
      ctx.font = `600 16px ${FONT_MONO}`;
      ctx.fillText(row, 84, y + 25, w - 108);
    });
  });
}

const WALL_HEAT_COLORS: Readonly<Record<HeatLevel, string>> = {
  0: '#16243d',
  1: '#0f5c63',
  2: '#129489',
  3: '#18c2b2',
  4: '#7bf0df',
};

/** 办公室左墙实时 GitHub 活跃大屏贴图（读取真实 contributions）。 */
export function createGithubWallTexture(
  contributions: Contributions | null,
): THREE.CanvasTexture {
  return makeCanvas(768, 360, (ctx, w, h) => {
    ctx.fillStyle = '#0d192b';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#12b5a6';
    ctx.fillRect(0, 0, w, 8);

    ctx.fillStyle = '#f8fafc';
    ctx.font = `700 28px ${FONT_SANS}`;
    ctx.fillText(text.githubWallTitle, 32, 56);

    const weeks =
      contributions && contributions.days.length > 0
        ? recentContributionWeeks(contributions.days, RECENT_HEAT_WEEKS)
        : [];

    if (contributions && weeks.length > 0) {
      ctx.fillStyle = '#7bf0df';
      ctx.font = `700 30px ${FONT_MONO}`;
      ctx.textAlign = 'right';
      ctx.fillText(
        `${contributions.total.toLocaleString('en-US')} ${text.githubWallUnit}`,
        w - 32,
        56,
      );
      ctx.textAlign = 'left';

      const peak = maxCountInWeeks(weeks);
      const cell = 21;
      const pitch = 26;
      const startX = 42;
      const startY = 104;
      weeks.forEach((week, col) => {
        week.slots.forEach((slot, row) => {
          const level = slot.day ? heatLevel(slot.day.count, peak) : 0;
          ctx.fillStyle = WALL_HEAT_COLORS[level];
          ctx.fillRect(startX + col * pitch, startY + row * pitch, cell, cell);
        });
      });
    } else {
      ctx.fillStyle = '#94a3b8';
      ctx.font = `600 24px ${FONT_SANS}`;
      ctx.fillText(text.githubWallEmpty, 32, 180);
    }
  });
}

/** 战术玻璃白板贴图（架构箭头与彩色便利贴）。 */
export function createWhiteboardTexture(): THREE.CanvasTexture {
  return makeCanvas(512, 340, (ctx, w, h) => {
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 4;
    ctx.strokeRect(4, 4, w - 8, h - 8);

    ctx.fillStyle = '#1e293b';
    ctx.font = `700 24px ${FONT_SANS}`;
    ctx.fillText(text.whiteboardTitle, 28, 46);

    // 简笔架构流程图
    ctx.strokeStyle = '#2f6bff';
    ctx.lineWidth = 3;
    ctx.strokeRect(36, 76, 118, 54);
    ctx.strokeRect(202, 76, 118, 54);
    ctx.strokeRect(364, 76, 110, 54);
    ctx.beginPath();
    ctx.moveTo(154, 103);
    ctx.lineTo(202, 103);
    ctx.moveTo(320, 103);
    ctx.lineTo(364, 103);
    ctx.stroke();

    // 彩色便利贴
    const colors = ['#ffc233', '#ff6b5a', '#12b5a6', '#7a5cff'];
    text.whiteboardNotes.forEach((note, idx) => {
      const nx = 34 + idx * 116;
      const ny = 186 + (idx % 2) * 14;
      ctx.fillStyle = colors[idx % colors.length] ?? '#ffc233';
      ctx.fillRect(nx, ny, 98, 92);
      ctx.fillStyle = idx === 0 ? '#1e293b' : '#ffffff';
      ctx.font = `700 15px ${FONT_SANS}`;
      ctx.fillText(note, nx + 10, ny + 48);
    });
  });
}

/** 首页工位右侧「委托信」信封贴图。 */
export function createLetterEnvelopeTexture(): THREE.CanvasTexture {
  return makeCanvas(512, 340, (ctx, w, h) => {
    // 温润米白特种信封纸
    ctx.fillStyle = '#f6eedc';
    ctx.fillRect(0, 0, w, h);

    // 细腻纸张折痕与封口三角线
    ctx.strokeStyle = '#d4c3a3';
    ctx.lineWidth = 4;
    ctx.strokeRect(10, 10, w - 20, h - 20);
    ctx.beginPath();
    ctx.moveTo(12, 14);
    ctx.lineTo(w * 0.5, h * 0.44);
    ctx.lineTo(w - 12, 14);
    ctx.stroke();

    // 顶部琥珀航空条
    ctx.fillStyle = '#d97706';
    ctx.fillRect(10, 10, w - 20, 12);

    // 居中火漆印章
    ctx.fillStyle = '#dc4c3e';
    ctx.beginPath();
    ctx.arc(w * 0.5, h * 0.44, 28, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#f59e0b';
    ctx.lineWidth = 3;
    ctx.stroke();

    // 标题与落款：放在封口三角下方区域的中间
    ctx.fillStyle = '#1e293b';
    ctx.font = `700 38px ${FONT_SANS}`;
    ctx.fillText(text.deskLetterTitle, 44, 270);

    ctx.textAlign = 'right';
    ctx.fillStyle = '#92400e';
    ctx.font = `700 24px ${FONT_SANS}`;
    ctx.fillText(text.deskLetterFrom, w - 44, 270);
  });
}

/** 主屏直播画面上的极简 HUD 边框贴图（透明中间露出实时 RenderTarget）。 */
export function createLiveScreenOverlayTexture(
  isTouch: boolean,
): THREE.CanvasTexture {
  return makeCanvas(1024, 584, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);

    // 顶部小状态栏
    ctx.fillStyle = 'rgba(7, 13, 24, 0.72)';
    ctx.fillRect(0, 0, w, 46);
    ctx.fillStyle = '#ff6b5a';
    ctx.beginPath();
    ctx.arc(28, 23, 6, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#f8fafc';
    ctx.font = `700 18px ${FONT_MONO}`;
    ctx.fillText(text.deskLiveBadge, 46, 29);

    // 底部提示栏
    ctx.fillStyle = 'rgba(7, 13, 24, 0.78)';
    ctx.fillRect(0, h - 54, w, 54);
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(0, h - 54, w, 2);

    const prompt = isTouch ? text.deskEnterPromptTouch : text.deskEnterPrompt;
    ctx.fillStyle = '#f8fafc';
    ctx.font = `700 22px ${FONT_SANS}`;
    ctx.textAlign = 'center';
    ctx.fillText(prompt, w * 0.5, h - 19);
  });
}

/** 全息光环扫描线纹理（用于前台接待员小码聚焦时的全息圆柱光幕）。 */
export function createHologramScanTexture(): THREE.CanvasTexture {
  const tex = makeCanvas(64, 256, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    for (let y = 0; y < h; y += 8) {
      const fade = Math.sin((y / h) * Math.PI);
      const alpha = (0.12 + fade * 0.42).toFixed(3);
      ctx.fillStyle = `rgba(56, 217, 255, ${alpha})`;
      ctx.fillRect(0, y, w, 3);
    }
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, 'rgba(56, 217, 255, 0)');
    grad.addColorStop(0.5, 'rgba(56, 217, 255, 0.22)');
    grad.addColorStop(1, 'rgba(56, 217, 255, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
  });
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}
