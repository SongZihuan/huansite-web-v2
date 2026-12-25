import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import { describe, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import {
  ogDirectoryProblems,
  ogMetaProblems,
  pngSize,
} from '../scripts/audit/og.ts';
import { OG_IMAGE_HEIGHT, OG_IMAGE_WIDTH } from '../web/app/lib/meta.ts';
import { OG_IMAGES } from '../web/app/lib/pages.ts';

const ogDir = fileURLToPath(new URL('../web/public/og/', import.meta.url));

function fileName(path: string): string {
  return path.replace(/^\/og\//, '');
}

describe('静态 OG 分享图', () => {
  test('web/public/og 只有中英文书桌图和办公室室内图三个文件', async () => {
    const files = await readdir(ogDir);
    assert.deepEqual(
      [...files].sort(),
      OG_IMAGES.map((image) => fileName(image.path)).sort(),
    );
  });

  for (const image of OG_IMAGES) {
    test(`${image.path} 的 PNG 头宽高是 1200×630`, async () => {
      const bytes = await readFile(`${ogDir}${fileName(image.path)}`);
      assert.deepEqual(pngSize(bytes), {
        width: Number(OG_IMAGE_WIDTH),
        height: Number(OG_IMAGE_HEIGHT),
      });
    });
  }

  test('pngSize 对非 PNG 返回 undefined', () => {
    assert.equal(pngSize(new Uint8Array(32)), undefined);
  });
});

describe('OG 构建产物检查', () => {
  test('og/ 目录多出文件时报出文件名', () => {
    assert.deepEqual(
      ogDirectoryProblems(
        ['default.png', 'default-en.png', 'office.png', 'old.png'],
        ['default.png', 'default-en.png', 'office.png'],
      ),
      ['og/ 目录多出 old.png'],
    );
  });

  test('og:image 指向正确且 twitter:image 不同时只报 twitter:image', () => {
    const html =
      '<meta property="og:image" content="https://a/og/office.png"/>' +
      '<meta name="twitter:image" content="https://a/og/default.png"/>';
    assert.deepEqual(ogMetaProblems('/x', html, 'https://a/og/office.png'), [
      '/x twitter:image 是 https://a/og/default.png，应为 https://a/og/office.png',
    ]);
  });

  test('传入 expectedAlt 且 alt 不匹配时报出对应标签', () => {
    const html =
      '<meta property="og:image" content="https://a/og/default-en.png"/>' +
      '<meta property="og:image:alt" content="wrong og alt"/>' +
      '<meta name="twitter:image" content="https://a/og/default-en.png"/>' +
      '<meta name="twitter:image:alt" content="wrong twitter alt"/>';
    assert.deepEqual(
      ogMetaProblems('/en', html, 'https://a/og/default-en.png', 'right alt'),
      [
        '/en og:image:alt 是 wrong og alt，应为 right alt',
        '/en twitter:image:alt 是 wrong twitter alt，应为 right alt',
      ],
    );
  });
});
