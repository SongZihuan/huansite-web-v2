import assert from 'node:assert/strict';
import {
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, test } from 'node:test';
import { contentHashedAsset, writeHeaders } from './headers.ts';
import { externalizeInlineScripts } from './inline-scripts.ts';

const MODULE_BODY =
  'import "/assets/manifest.js";\nimport * as route0 from "/assets/root.js";\nimport("/assets/entry.client.js");';

function withClient(files: Record<string, string>, run: (dir: string) => void) {
  const dir = mkdtempSync(join(tmpdir(), 'huansite-inline-scripts-'));
  try {
    for (const [name, html] of Object.entries(files)) {
      const path = join(dir, name);
      mkdirSync(join(path, '..'), { recursive: true });
      writeFileSync(path, html);
    }
    run(dir);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

describe('外置可执行内联脚本', () => {
  test('经典脚本改为 src 且不加 async 或 defer，文件正文与原文一致', () => {
    const body = 'window.__reactRouterContext = {};';
    withClient({ 'index.html': `<script>${body}</script>` }, (dir) => {
      externalizeInlineScripts(dir);
      const html = readFileSync(join(dir, 'index.html'), 'utf8');
      const name = readdirSync(join(dir, 'assets'))[0];
      assert.equal(html, `<script src="/assets/${name}"></script>`);
      assert.equal(/\basync\b|\bdefer\b/.test(html), false);
      assert.equal(readFileSync(join(dir, 'assets', name ?? ''), 'utf8'), body);
    });
  });

  test('type=module 外置后保留 type、去掉 async，绝对 import 原样留在文件里', () => {
    withClient(
      {
        'index.html': `<script type="module" async="">${MODULE_BODY}</script>`,
      },
      (dir) => {
        externalizeInlineScripts(dir);
        const html = readFileSync(join(dir, 'index.html'), 'utf8');
        const name = readdirSync(join(dir, 'assets'))[0] ?? '';
        assert.equal(
          html,
          `<script type="module" src="/assets/${name}"></script>`,
        );
        assert.equal(
          readFileSync(join(dir, 'assets', name), 'utf8'),
          MODULE_BODY,
        );
      },
    );
  });

  test('相同正文只写一份，多个页面共用同一个 src', () => {
    const shared = 'window.__reactRouterContext.streamController.close();';
    withClient(
      {
        'index.html': `<script>${shared}</script><script>home();</script>`,
        'about/index.html': `<script>${shared}</script><script>about();</script>`,
      },
      (dir) => {
        const written = externalizeInlineScripts(dir);
        const home = readFileSync(join(dir, 'index.html'), 'utf8');
        const about = readFileSync(join(dir, 'about/index.html'), 'utf8');
        const sharedSrc = home.match(/src="([^"]+)"/)?.[1];
        assert.equal(written.length, 3);
        assert.equal(about.includes(`src="${sharedSrc}"`), true);
      },
    );
  });

  test('application/ld+json 与 importmap 仍内联，带 src 的脚本保持不变', () => {
    const html = [
      '<script src="/assets/app.js"></script>',
      '<script type="application/ld+json">{"@type":"WebSite"}</script>',
      '<script type="importmap">{"imports":{}}</script>',
      '<script type="application/json">{"ok":true}</script>',
    ].join('');
    withClient({ 'index.html': html }, (dir) => {
      const written = externalizeInlineScripts(dir);
      assert.equal(readFileSync(join(dir, 'index.html'), 'utf8'), html);
      assert.equal(written.length, 0);
    });
  });

  test('404.html 里的可执行内联脚本也被外置', () => {
    withClient({ '404.html': '<script>missing();</script>' }, (dir) => {
      externalizeInlineScripts(dir);
      const html = readFileSync(join(dir, '404.html'), 'utf8');
      assert.equal(
        /<script(?![^>]*\bsrc=)[^>]*>[\s\S]*?<\/script>/i.test(html),
        false,
      );
      assert.equal(html.includes('src="/assets/inline-'), true);
    });
  });

  test('外置文件名满足内容哈希规则，并写入一年 immutable 缓存', () => {
    withClient({ 'index.html': '<script>window.__ok=1;</script>' }, (dir) => {
      const written = externalizeInlineScripts(dir);
      writeHeaders(dir);
      const headers = readFileSync(join(dir, '_headers'), 'utf8');
      const path = written[0]?.path ?? '';
      assert.equal(contentHashedAsset(path), true);
      assert.equal(
        headers.includes(
          `${path}\n  ! Cache-Control\n  Cache-Control: public, max-age=31536000, immutable`,
        ),
        true,
      );
    });
  });

  test('外置后的 HTML 不再有可执行内联脚本，JSON-LD 仍内联', () => {
    const ld = '<script type="application/ld+json">{"@type":"Person"}</script>';
    withClient(
      {
        'index.html': `${ld}<script>boot();</script><script type="module" async="">${MODULE_BODY}</script>`,
        '404.html': '<script>missing();</script>',
      },
      (dir) => {
        externalizeInlineScripts(dir);
        for (const name of ['index.html', '404.html']) {
          const html = readFileSync(join(dir, name), 'utf8');
          assert.equal(executableInlineLeft(html), false, name);
        }
        assert.equal(
          readFileSync(join(dir, 'index.html'), 'utf8').includes(ld),
          true,
        );
      },
    );
  });
});

function executableInlineLeft(html: string): boolean {
  for (const match of html.matchAll(
    /<script\b([^>]*)>([\s\S]*?)<\/script>/gi,
  )) {
    const attrs = match[1] ?? '';
    const body = match[2] ?? '';
    if (!body || /\bsrc\s*=/i.test(attrs)) continue;
    const type =
      /\btype\s*=\s*"([^"]*)"/i.exec(attrs)?.[1]?.toLowerCase() ?? '';
    if (
      type === '' ||
      type === 'module' ||
      type.startsWith('text/javascript')
    ) {
      return true;
    }
  }
  return false;
}
