import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, test } from 'node:test';
import { inlineScriptHashes } from './inline-scripts.ts';

describe('inlineScriptHashes', () => {
  test('为可执行内联脚本生成 sha256，跳过外链脚本与 application/ld+json 数据块', () => {
    const dir = mkdtempSync(join(tmpdir(), 'huansite-inline-scripts-'));
    try {
      writeFileSync(
        join(dir, 'index.html'),
        [
          '<script src="/assets/app.js"></script>',
          '<script type="application/ld+json">{"@type":"WebSite"}</script>',
          '<script>window.__ok=1;</script>',
        ].join(''),
      );
      const hashes = inlineScriptHashes(dir);
      assert.equal(hashes.length, 1);
      assert.equal(hashes[0]?.startsWith('sha256-'), true);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
