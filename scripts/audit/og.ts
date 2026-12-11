/**
 * 依赖输入：OG 图的字节内容、og/ 目录的文件名清单、页面 HTML 与该页应使用的 OG 图绝对地址。
 * 目标输出：PNG 头里的宽高，以及 OG 图尺寸、og/ 目录内容、og:image 与 twitter:image 指向的失败文字。
 * 任务边界：纯函数，不读文件、不发请求。约定的尺寸和图片清单由调用方传入。
 */

export type ImageSize = { readonly width: number; readonly height: number };

const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

/** 从 PNG 文件头（签名 + IHDR）读出宽高；不是 PNG 时返回 undefined。 */
export function pngSize(bytes: Uint8Array): ImageSize | undefined {
  if (bytes.length < 24) return undefined;
  if (PNG_SIGNATURE.some((byte, index) => bytes[index] !== byte)) {
    return undefined;
  }
  const ihdr = String.fromCharCode(...bytes.subarray(12, 16));
  if (ihdr !== 'IHDR') return undefined;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  return { width: view.getUint32(16), height: view.getUint32(20) };
}

/** OG 图必须是指定宽高的 PNG。 */
export function ogImageSizeProblems(
  path: string,
  bytes: Uint8Array,
  expected: ImageSize,
): string[] {
  const size = pngSize(bytes);
  if (!size) return [`OG 图 ${path} 不是 PNG`];
  if (size.width !== expected.width || size.height !== expected.height) {
    return [
      `OG 图 ${path} 尺寸 ${size.width}×${size.height}，应为 ${expected.width}×${expected.height}`,
    ];
  }
  return [];
}

/** og/ 目录只能包含约定的文件，且一个不缺。 */
export function ogDirectoryProblems(
  files: readonly string[],
  expected: readonly string[],
): string[] {
  const extra = files.filter((file) => !expected.includes(file));
  const missing = expected.filter((file) => !files.includes(file));
  return [
    ...extra.map((file) => `og/ 目录多出 ${file}`),
    ...missing.map((file) => `og/ 目录缺少 ${file}`),
  ];
}

function metaContent(
  html: string,
  attr: 'property' | 'name',
  key: string,
): string[] {
  const pattern = new RegExp(
    `<meta\\s+${attr}="${key.replace(/[.:]/g, '\\$&')}"\\s+content="([^"]*)"`,
    'g',
  );
  return [...html.matchAll(pattern)].map((match) => match[1] ?? '');
}

/** 页面的 og:image 与 twitter:image 各只有一个，且都指向该页应使用的 OG 图。 */
export function ogMetaProblems(
  label: string,
  html: string,
  expectedUrl: string,
): string[] {
  const failures: string[] = [];
  for (const [attr, key] of [
    ['property', 'og:image'],
    ['name', 'twitter:image'],
  ] as const) {
    const values = metaContent(html, attr, key);
    if (values.length !== 1 || values[0] !== expectedUrl) {
      failures.push(
        `${label} ${key} 是 ${values.join('、') || '空'}，应为 ${expectedUrl}`,
      );
    }
  }
  return failures;
}
