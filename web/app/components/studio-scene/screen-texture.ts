/**
 * 依赖输入：浏览器 Canvas2D 上下文与当前滚动时间。
 * 目标输出：程序化生成的显示器实时代码贴图、副屏遥测贴图、深色胡桃木桌面纹理与柔光贴图。
 * 任务边界：纯本地 CanvasTexture 生成与更新，不发起任何外部网络请求。
 */
import * as THREE from 'three';
import { text } from './text.ts';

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

export function createSideScreenTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 360;
  canvas.height = 560;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#070d18';
    ctx.fillRect(0, 0, 360, 560);

    ctx.fillStyle = '#0f1c30';
    ctx.fillRect(0, 0, 360, 36);
    ctx.font = '600 13px "SF Mono", ui-monospace, monospace';
    ctx.fillStyle = '#38bdf8';
    ctx.fillText('SYSTEM TELEMETRY', 18, 23);

    // Subtle bar graph representing commit / build activity
    const bars = [
      0.32, 0.54, 0.45, 0.78, 0.62, 0.91, 0.73, 0.84, 0.48, 0.95, 0.68, 0.88,
    ];
    for (let i = 0; i < bars.length; i++) {
      const ratio = bars[i] ?? 0.5;
      const bh = ratio * 110;
      ctx.fillStyle = i % 3 === 0 ? '#38bdf8' : '#1e3a5f';
      ctx.fillRect(22 + i * 26, 178 - bh, 16, bh);
    }

    // Route nodes
    const rows = [
      { tag: '01', name: '/projects', color: '#38bdf8' },
      { tag: '02', name: '/writing/anchor', color: '#f59e0b' },
      { tag: '03', name: '/chat', color: '#34d399' },
    ];
    let y = 240;
    for (const row of rows) {
      ctx.fillStyle = '#0e1729';
      ctx.fillRect(18, y, 324, 52);
      ctx.fillStyle = row.color;
      ctx.fillRect(18, y, 4, 52);
      ctx.font = '700 14px "SF Mono", ui-monospace, monospace';
      ctx.fillStyle = row.color;
      ctx.fillText(row.tag, 34, y + 31);
      ctx.fillStyle = '#e2e8f0';
      ctx.fillText(row.name, 72, y + 31);
      y += 66;
    }

    // Status lines at bottom
    ctx.font = '500 12px "SF Mono", ui-monospace, monospace';
    ctx.fillStyle = '#64748b';
    ctx.fillText('MEM  128MB  |  FPS  60', 22, 476);
    ctx.fillText('NODE v24.0  |  EDGE READY', 22, 500);
    ctx.fillStyle = '#34d399';
    ctx.fillText('LINK ESTABLISHED', 22, 526);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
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
