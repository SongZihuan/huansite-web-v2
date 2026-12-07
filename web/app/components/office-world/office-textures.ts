/**
 * 依赖输入：业务条目（名称、一句话、角色、站点地址）与强调色；屏幕示意内容在同目录 text.ts。
 * 目标输出：深夜双工位工作室使用的纯本地 CanvasTexture（深色石板地面、各业务主屏与竖副屏 UI 贴图）。
 * 任务边界：仅生成本地程序化 Three.js 纹理（单张不超过 1024px），不发起外部网络请求。
 */
import * as THREE from 'three';
import type { Business } from '#/lib/businesses.ts';
import { text } from './text.ts';

function finalizeTexture(
  canvas: HTMLCanvasElement,
  repeat?: readonly [number, number],
): THREE.CanvasTexture {
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.minFilter = THREE.LinearFilter;
  texture.magFilter = THREE.LinearFilter;
  if (repeat) {
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
    texture.repeat.set(repeat[0], repeat[1]);
  }
  texture.needsUpdate = true;
  return texture;
}

export function createSlateFloorTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#090d16';
    ctx.fillRect(0, 0, 512, 512);

    // Subtle stone panel tonal variation
    const tiles = 4;
    const step = 512 / tiles;
    for (let r = 0; r < tiles; r++) {
      for (let c = 0; c < tiles; c++) {
        const delta = ((r * 7 + c * 13) % 5) - 2;
        const v = 12 + delta;
        ctx.fillStyle = `rgb(${v}, ${v + 5}, ${v + 14})`;
        ctx.fillRect(c * step + 2, r * step + 2, step - 4, step - 4);
      }
    }

    // Fine architectural brushed-metal joint lines
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.08)';
    ctx.lineWidth = 1.5;
    for (let i = 0; i <= 512; i += step) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i, 512);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, i);
      ctx.lineTo(512, i);
      ctx.stroke();
    }
  }
  return finalizeTexture(canvas, [4, 2.4]);
}

function drawWindowHeader(
  ctx: CanvasRenderingContext2D,
  w: number,
  domain: string,
  badge: string,
  accent: string,
): void {
  ctx.fillStyle = '#0d1526';
  ctx.fillRect(0, 0, w, 40);
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(0, 39, w, 1);

  const dots = ['#334155', '#475569', accent];
  for (let i = 0; i < dots.length; i++) {
    ctx.beginPath();
    ctx.arc(22 + i * 18, 20, 4.5, 0, Math.PI * 2);
    ctx.fillStyle = dots[i] ?? accent;
    ctx.fill();
  }

  ctx.font = '600 13px "SF Mono", "JetBrains Mono", ui-monospace, monospace';
  ctx.fillStyle = '#94a3b8';
  ctx.fillText(domain, 84, 24);

  ctx.fillStyle = accent;
  const badgeW = ctx.measureText(badge).width;
  ctx.fillText(badge, w - badgeW - 20, 24);
}

function siteHost(url: string): string {
  try {
    return new URL(url).host.toUpperCase();
  } catch {
    return url.toUpperCase();
  }
}

function drawTitleBar(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  business: Business,
  accent: string,
): void {
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, h - 54, w, 54);
  ctx.fillStyle = accent;
  ctx.fillRect(0, h - 54, w, 2);
  ctx.font = '700 18px "PingFang SC", "Noto Sans SC", sans-serif';
  ctx.fillStyle = '#f8fafc';
  ctx.fillText(business.name, 24, h - 21);
  const nameW = ctx.measureText(business.name).width;
  ctx.font = '500 14px "PingFang SC", "Noto Sans SC", sans-serif';
  ctx.fillStyle = '#94a3b8';
  ctx.fillText(business.tagline, 24 + nameW + 20, h - 22);
}

function drawScanlines(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
): void {
  ctx.fillStyle = 'rgba(255, 255, 255, 0.02)';
  for (let y = 0; y < h; y += 4) {
    ctx.fillRect(0, y, w, 1);
  }
}

function drawInvestKpis(ctx: CanvasRenderingContext2D): void {
  const tones = ['#e2e8f0', '#fbbf24', '#34d399', '#38bdf8'];
  const kpis = text.invest.kpis;
  for (let i = 0; i < kpis.length; i++) {
    const kpi = kpis[i];
    if (!kpi) continue;
    const y = 62 + i * 76;
    ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
    ctx.fillRect(24, y, 178, 62);
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(24, y, 3, 62);
    ctx.font = '500 12px "PingFang SC", "Noto Sans SC", sans-serif';
    ctx.fillStyle = '#94a3b8';
    ctx.fillText(kpi.label, 38, y + 22);
    ctx.font = '700 20px "SF Mono", "JetBrains Mono", ui-monospace, monospace';
    ctx.fillStyle = tones[i] ?? '#e2e8f0';
    ctx.fillText(kpi.value, 38, y + 48);
  }
}

function traceCompoundCurve(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  cw: number,
  ch: number,
): void {
  const denom = Math.exp(1.48) - 1;
  for (let i = 0; i <= 40; i++) {
    const t = i / 40;
    const px = cx + 18 + t * (cw - 36);
    const val = (Math.exp(t * 1.48) - 1) / denom;
    const py = cy + ch - 24 - val * (ch - 56);
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
}

function drawInvestChart(ctx: CanvasRenderingContext2D): void {
  const cx = 228;
  const cy = 62;
  const cw = 514;
  const ch = 290;
  ctx.fillStyle = 'rgba(10, 17, 30, 0.9)';
  ctx.fillRect(cx, cy, cw, ch);
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.16)';
  ctx.lineWidth = 1;
  ctx.strokeRect(cx, cy, cw, ch);

  ctx.strokeStyle = 'rgba(148, 163, 184, 0.08)';
  for (let row = 1; row < 5; row++) {
    const gy = cy + (ch / 5) * row;
    ctx.beginPath();
    ctx.moveTo(cx, gy);
    ctx.lineTo(cx + cw, gy);
    ctx.stroke();
  }

  const targetY = cy + 68;
  ctx.save();
  ctx.setLineDash([6, 6]);
  ctx.strokeStyle = 'rgba(52, 211, 153, 0.72)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(cx + 12, targetY);
  ctx.lineTo(cx + cw - 12, targetY);
  ctx.stroke();
  ctx.restore();

  ctx.font = '600 12px "SF Mono", ui-monospace, monospace';
  ctx.fillStyle = '#34d399';
  ctx.fillText(text.invest.target, cx + 20, targetY - 8);

  for (let i = 0; i < 14; i++) {
    const t = i / 13;
    const bx = cx + 22 + t * (cw - 56);
    const bh = 28 + t * 110;
    ctx.fillStyle = 'rgba(148, 163, 184, 0.2)';
    ctx.fillRect(bx - 8, cy + ch - 18 - bh, 16, bh);
  }

  ctx.beginPath();
  traceCompoundCurve(ctx, cx, cy, cw, ch);
  ctx.lineTo(cx + cw - 18, cy + ch - 18);
  ctx.lineTo(cx + 18, cy + ch - 18);
  ctx.closePath();
  const areaGrad = ctx.createLinearGradient(0, cy + 20, 0, cy + ch);
  areaGrad.addColorStop(0, 'rgba(245, 158, 11, 0.36)');
  areaGrad.addColorStop(1, 'rgba(245, 158, 11, 0.02)');
  ctx.fillStyle = areaGrad;
  ctx.fill();

  ctx.beginPath();
  traceCompoundCurve(ctx, cx, cy, cw, ch);
  ctx.strokeStyle = '#fbbf24';
  ctx.lineWidth = 3.5;
  ctx.stroke();

  const hitX = cx + 18 + 0.84 * (cw - 36);
  ctx.beginPath();
  ctx.arc(hitX, targetY, 6, 0, Math.PI * 2);
  ctx.fillStyle = '#fef3c7';
  ctx.fill();
  ctx.strokeStyle = '#f59e0b';
  ctx.lineWidth = 3;
  ctx.stroke();
}

function createInvestMainScreenTexture(
  business: Business,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 768;
  canvas.height = 440;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const w = canvas.width;
    const h = canvas.height;
    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#070b14');
    bg.addColorStop(1, '#0c1322');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    const glow = ctx.createRadialGradient(
      w * 0.65,
      h * 0.45,
      20,
      w * 0.65,
      h * 0.45,
      320,
    );
    glow.addColorStop(0, 'rgba(245, 158, 11, 0.18)');
    glow.addColorStop(1, 'rgba(245, 158, 11, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, w, h);

    drawWindowHeader(
      ctx,
      w,
      siteHost(business.url),
      text.invest.badge,
      '#f59e0b',
    );
    drawInvestKpis(ctx);
    drawInvestChart(ctx);

    drawTitleBar(ctx, w, h, business, '#f59e0b');

    drawScanlines(ctx, w, h);
  }
  return finalizeTexture(canvas);
}

function createInvestSideScreenTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 320;
  canvas.height = 480;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#070b14';
    ctx.fillRect(0, 0, 320, 480);
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, 320, 36);
    ctx.font = '700 13px "SF Mono", ui-monospace, monospace';
    ctx.fillStyle = '#f59e0b';
    ctx.fillText(text.invest.ledgerTitle, 18, 23);

    let y = 64;
    for (const row of text.invest.milestones) {
      ctx.fillStyle = '#0e1729';
      ctx.fillRect(18, y, 284, 72);
      ctx.fillStyle = '#f59e0b';
      ctx.fillRect(18, y, 4, 72);
      ctx.font = '700 14px "SF Mono", ui-monospace, monospace';
      ctx.fillStyle = '#fbbf24';
      ctx.fillText(row.yr, 34, y + 28);
      ctx.fillStyle = '#f8fafc';
      ctx.fillText(row.amt, 196, y + 28);
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(34, y + 44, 248, 10);
      ctx.fillStyle = '#f59e0b';
      ctx.fillRect(34, y + 44, Math.round(248 * row.ratio), 10);
      y += 88;
    }

    ctx.font = '600 12px "SF Mono", ui-monospace, monospace';
    ctx.fillStyle = '#34d399';
    ctx.fillText(text.invest.delta, 22, 444);
  }
  return finalizeTexture(canvas);
}

function createLaunchMainScreenTexture(
  business: Business,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 768;
  canvas.height = 440;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const w = canvas.width;
    const h = canvas.height;
    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#070c16');
    bg.addColorStop(1, '#0b1426');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    const glow = ctx.createRadialGradient(
      w * 0.35,
      h * 0.48,
      20,
      w * 0.35,
      h * 0.48,
      320,
    );
    glow.addColorStop(0, 'rgba(56, 189, 248, 0.2)');
    glow.addColorStop(1, 'rgba(56, 189, 248, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, w, h);

    drawWindowHeader(
      ctx,
      w,
      siteHost(business.url),
      text.launch.badge,
      '#38bdf8',
    );

    // URL Paste Bar
    ctx.fillStyle = '#0e182c';
    ctx.fillRect(24, 58, 560, 44);
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.45)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(24, 58, 560, 44);
    ctx.font = '500 14px "SF Mono", ui-monospace, monospace';
    ctx.fillStyle = '#cbd5e1';
    ctx.fillText(text.launch.pasteUrl, 40, 85);

    ctx.fillStyle = '#0284c7';
    ctx.fillRect(598, 58, 146, 44);
    ctx.font = '700 14px "PingFang SC", "Noto Sans SC", sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.fillText(text.launch.generate, 628, 85);

    // Generated site preview window (left)
    ctx.fillStyle = '#091224';
    ctx.fillRect(24, 120, 434, 246);
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.2)';
    ctx.strokeRect(24, 120, 434, 246);

    // Mini phone frame inside preview
    ctx.fillStyle = '#111d36';
    ctx.fillRect(48, 144, 124, 198);
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 2;
    ctx.strokeRect(48, 144, 124, 198);
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(88, 152, 44, 5);
    ctx.fillStyle = '#0ea5e9';
    ctx.fillRect(82, 182, 56, 56);
    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(68, 256, 84, 9);
    ctx.fillStyle = '#64748b';
    ctx.fillRect(64, 276, 92, 6);
    ctx.fillRect(74, 290, 72, 6);

    // Landing page copy mockup beside phone
    ctx.font = '700 22px "PingFang SC", "Noto Sans SC", sans-serif';
    ctx.fillStyle = '#f8fafc';
    ctx.fillText(text.launch.previewTitle, 200, 186);
    ctx.font = '500 13px "PingFang SC", "Noto Sans SC", sans-serif';
    ctx.fillStyle = '#94a3b8';
    text.launch.previewLines.forEach((line, i) => {
      ctx.fillText(line, 200, 214 + i * 24);
    });

    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(200, 266, 118, 34);
    ctx.font = '700 13px "SF Mono", ui-monospace, monospace';
    ctx.fillStyle = '#041220';
    ctx.fillText(text.launch.storeButton, 214, 288);

    ctx.fillStyle = '#16233d';
    ctx.fillRect(328, 266, 98, 34);
    ctx.fillStyle = '#cbd5e1';
    ctx.fillText(text.launch.langButton, 348, 288);

    // Right output checklist panel
    const outputs = text.launch.outputs;
    for (let i = 0; i < outputs.length; i++) {
      const item = outputs[i];
      if (!item) continue;
      const y = 120 + i * 86;
      ctx.fillStyle = '#0e172a';
      ctx.fillRect(478, y, 266, 74);
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(478, y, 4, 74);
      ctx.font = '700 11px "SF Mono", ui-monospace, monospace';
      ctx.fillStyle = '#38bdf8';
      ctx.fillText(item.tag, 494, y + 24);
      ctx.fillStyle = '#34d399';
      ctx.fillText(item.status, 686, y + 24);
      ctx.font = '700 16px "PingFang SC", "Noto Sans SC", sans-serif';
      ctx.fillStyle = '#f8fafc';
      ctx.fillText(item.name, 494, y + 54);
    }

    // Bottom bar
    drawTitleBar(ctx, w, h, business, '#38bdf8');

    drawScanlines(ctx, w, h);
  }
  return finalizeTexture(canvas);
}

function createLaunchSideScreenTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 320;
  canvas.height = 480;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#070c16';
    ctx.fillRect(0, 0, 320, 480);
    ctx.fillStyle = '#0f1c30';
    ctx.fillRect(0, 0, 320, 36);
    ctx.font = '700 13px "SF Mono", ui-monospace, monospace';
    ctx.fillStyle = '#38bdf8';
    ctx.fillText(text.launch.pipelineTitle, 18, 23);

    const colors = ['#38bdf8', '#34d399', '#38bdf8', '#a78bfa'];
    let y = 64;
    for (const [i, row] of text.launch.routes.entries()) {
      const color = colors[i] ?? '#38bdf8';
      ctx.fillStyle = '#0e1729';
      ctx.fillRect(18, y, 284, 72);
      ctx.fillStyle = color;
      ctx.fillRect(18, y, 4, 72);
      ctx.font = '700 15px "SF Mono", ui-monospace, monospace';
      ctx.fillStyle = '#f8fafc';
      ctx.fillText(row.path, 34, y + 32);
      ctx.font = '600 12px "SF Mono", ui-monospace, monospace';
      ctx.fillStyle = color;
      ctx.fillText(row.state, 34, y + 54);
      y += 88;
    }

    ctx.font = '600 12px "SF Mono", ui-monospace, monospace';
    ctx.fillStyle = '#34d399';
    ctx.fillText(text.launch.deploy, 22, 444);
  }
  return finalizeTexture(canvas);
}

// 已知业务有专属示意屏，其他业务用通用终端屏（名称与角色）。
export function createBusinessScreens(
  business: Business,
  accentHex: string,
): {
  readonly main: THREE.CanvasTexture;
  readonly side: THREE.CanvasTexture;
  readonly dispose: () => void;
} {
  if (business.id === 'invest-path-sim') {
    const main = createInvestMainScreenTexture(business);
    const side = createInvestSideScreenTexture();
    return {
      main,
      side,
      dispose: () => {
        main.dispose();
        side.dispose();
      },
    };
  }
  if (business.id === 'app-launch-kit') {
    const main = createLaunchMainScreenTexture(business);
    const side = createLaunchSideScreenTexture();
    return {
      main,
      side,
      dispose: () => {
        main.dispose();
        side.dispose();
      },
    };
  }
  const mainCanvas = document.createElement('canvas');
  mainCanvas.width = 768;
  mainCanvas.height = 440;
  const mctx = mainCanvas.getContext('2d');
  if (mctx) {
    mctx.fillStyle = '#080e1a';
    mctx.fillRect(0, 0, 768, 440);
    drawWindowHeader(
      mctx,
      768,
      text.generic.header,
      text.generic.badge,
      accentHex,
    );
    mctx.font = '700 40px "PingFang SC", "Noto Sans SC", sans-serif';
    mctx.fillStyle = '#f8fafc';
    mctx.fillText(business.name, 44, 210);
    mctx.font = '600 20px "PingFang SC", "Noto Sans SC", sans-serif';
    mctx.fillStyle = accentHex;
    mctx.fillText(business.role, 44, 256);
  }
  const sideCanvas = document.createElement('canvas');
  sideCanvas.width = 320;
  sideCanvas.height = 480;
  const sctx = sideCanvas.getContext('2d');
  if (sctx) {
    sctx.fillStyle = '#080e1a';
    sctx.fillRect(0, 0, 320, 480);
    sctx.fillStyle = accentHex;
    sctx.fillRect(0, 0, 320, 6);
    sctx.font = '700 14px "SF Mono", ui-monospace, monospace';
    sctx.fillText(business.role, 24, 52);
  }
  const main = finalizeTexture(mainCanvas);
  const side = finalizeTexture(sideCanvas);
  return {
    main,
    side,
    dispose: () => {
      main.dispose();
      side.dispose();
    },
  };
}
