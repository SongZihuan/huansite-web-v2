/**
 * 依赖输入：地标标题、标签、强调色与天际线代码符号。
 * 目标输出：代码世界使用的纯本地 CanvasTexture（暗色代码网格地面、地标指示牌、巨型代码块立柱贴图）。
 * 任务边界：仅生成与配置 Three.js 纹理，不发起外部网络请求。
 */
import * as THREE from 'three';

function drawGridLines(
  ctx: CanvasRenderingContext2D,
  step: number,
  color: string,
  lineWidth: number,
): void {
  ctx.strokeStyle = color;
  ctx.lineWidth = lineWidth;
  for (let i = 0; i <= 1024; i += step) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 1024);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(1024, i);
    ctx.stroke();
  }
}

function drawGridCrosshairs(ctx: CanvasRenderingContext2D): void {
  const glyphs = ['0x01', 'fn()', '=>', '::', '{ }', '0xAF', '</>', '[ ]'];
  ctx.font = '500 14px "SF Mono", "JetBrains Mono", ui-monospace, monospace';
  for (let idx = 0; idx < 16; idx++) {
    const x = (idx % 4) * 256;
    const y = Math.floor(idx / 4) * 256;
    ctx.fillStyle = 'rgba(125, 211, 252, 0.42)';
    ctx.fillRect(x - 5, y - 1, 10, 2);
    ctx.fillRect(x - 1, y - 5, 2, 10);
    ctx.fillStyle = 'rgba(100, 116, 139, 0.26)';
    ctx.fillText(glyphs[idx % glyphs.length] ?? '0x00', x + 14, y + 24);
  }
}

export function createGroundGridTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 1024;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#070b14';
    ctx.fillRect(0, 0, 1024, 1024);
    drawGridLines(ctx, 64, 'rgba(56, 189, 248, 0.08)', 1);
    drawGridLines(ctx, 256, 'rgba(56, 189, 248, 0.22)', 2);
    drawGridCrosshairs(ctx);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(16, 16);
  texture.anisotropy = 4;
  texture.needsUpdate = true;
  return texture;
}

export function createLandmarkSignTexture(
  title: string,
  codeTag: string,
  accent: string,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 224;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, 512, 224);

    // Architectural dark glass plate
    ctx.fillStyle = 'rgba(7, 12, 22, 0.88)';
    ctx.fillRect(10, 10, 492, 204);

    // Subtle border
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.28)';
    ctx.lineWidth = 2;
    ctx.strokeRect(10, 10, 492, 204);

    // Glowing top accent bar
    ctx.fillStyle = accent;
    ctx.fillRect(10, 10, 492, 5);
    ctx.fillRect(10, 209, 120, 5);

    // Code sector label
    ctx.font = '700 22px "SF Mono", "JetBrains Mono", ui-monospace, monospace';
    ctx.fillStyle = accent;
    ctx.fillText(codeTag, 38, 66);

    // Main Chinese title
    ctx.font =
      '800 68px "PingFang SC", "Hiragino Sans GB", "Noto Sans SC", system-ui, sans-serif';
    ctx.fillStyle = '#f8fafc';
    ctx.fillText(title, 36, 158);

    // Corner chevron accent
    ctx.font = '700 38px "SF Mono", ui-monospace, monospace';
    ctx.fillStyle = accent;
    ctx.fillText('↗', 432, 152);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}

export function createCodeMonolithTexture(
  glyph: string,
  accent: string,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createLinearGradient(0, 0, 0, 512);
    grad.addColorStop(0, '#0a1222');
    grad.addColorStop(0.5, '#070c17');
    grad.addColorStop(1, '#04070e');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 512);

    // Vertical luminous edge strip
    ctx.fillStyle = accent;
    ctx.globalAlpha = 0.55;
    ctx.fillRect(0, 0, 4, 512);
    ctx.fillRect(252, 0, 4, 512);
    ctx.globalAlpha = 1;

    // Subtle background code bars
    ctx.fillStyle = 'rgba(148, 163, 184, 0.14)';
    for (let y = 32; y < 480; y += 22) {
      const barW = 48 + ((y * 37) % 130);
      ctx.fillRect(26, y, barW, 5);
    }

    // Hero architectural code symbol
    ctx.font = '800 92px "SF Mono", "JetBrains Mono", ui-monospace, monospace';
    ctx.fillStyle = accent;
    ctx.globalAlpha = 0.88;
    const textW = ctx.measureText(glyph).width;
    ctx.fillText(glyph, (256 - textW) * 0.5, 220);
    ctx.globalAlpha = 1;
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}
