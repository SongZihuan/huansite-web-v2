import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, test } from 'node:test';
import { placeNotFoundPage } from './not-found-page.ts';

describe('404 页归位', () => {
  test('把 404/index.html 挪成 404.html，并删掉 spa fallback', () => {
    const dir = mkdtempSync(join(tmpdir(), 'huansite-404-'));
    mkdirSync(join(dir, '404'));
    writeFileSync(join(dir, '404', 'index.html'), '<h1>missing</h1>');
    writeFileSync(join(dir, '__spa-fallback.html'), 'spa');
    placeNotFoundPage(dir);
    assert.equal(
      readFileSync(join(dir, '404.html'), 'utf8'),
      '<h1>missing</h1>',
    );
  });
});
