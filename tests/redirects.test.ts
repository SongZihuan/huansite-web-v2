import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, test } from 'node:test';
import {
  builtRedirectsProblems,
  parseRedirects,
  redirectOutcome,
} from '../scripts/audit/redirects.ts';
import { pages } from '../web/app/lib/pages.ts';

const source = readFileSync(
  new URL('../web/public/_redirects', import.meta.url),
  'utf8',
);
const { rules, problems } = parseRedirects(source);

const wrangler = JSON.parse(
  readFileSync(
    new URL('../wrangler.jsonc', import.meta.url),
    'utf8',
  ).replaceAll(/^\s*\/\/.*$/gm, ''),
) as { assets?: { run_worker_first?: string[] } };
const workerFirst = wrangler.assets?.run_worker_first ?? [];

function outcome(url: string) {
  return redirectOutcome(rules, workerFirst, url);
}

describe('web/public/_redirects', () => {
  test('每条规则都是三列、站内路径、301 或 302，没有语法问题', () => {
    assert.deepEqual(problems, []);
  });

  test('/index.html 301 到 /', () => {
    assert.deepEqual(outcome('/index.html'), {
      kind: 'redirect',
      status: 301,
      location: '/',
    });
  });

  test('/ 不跳转', () => {
    assert.deepEqual(outcome('/'), { kind: 'none' });
  });

  test('/en/office 302 到 /office', () => {
    assert.deepEqual(outcome('/en/office'), {
      kind: 'redirect',
      status: 302,
      location: '/office',
    });
  });

  test('/en/office/chat 302 到 /office', () => {
    assert.deepEqual(outcome('/en/office/chat'), {
      kind: 'redirect',
      status: 302,
      location: '/office',
    });
  });

  test('/en/office/writing/some-post 302 到 /office', () => {
    assert.deepEqual(outcome('/en/office/writing/some-post'), {
      kind: 'redirect',
      status: 302,
      location: '/office',
    });
  });

  test('/en/office 跳转时保留查询参数', () => {
    assert.deepEqual(outcome('/en/office?from=nav'), {
      kind: 'redirect',
      status: 302,
      location: '/office?from=nav',
    });
  });

  for (const [from, to] of [
    ['/opensource', '/projects'],
    ['/opensource/', '/projects'],
    ['/opensource/faq', '/projects'],
    ['/opensource/faq/', '/projects'],
    ['/opensource/security-policy', '/projects'],
    ['/opensource/security-policy/', '/projects'],
    ['/opensource/mit-license', '/projects'],
    ['/opensource/mit-license/', '/projects'],
    ['/contact', '/about'],
    ['/contact/', '/about'],
    ['/info/contact', '/about'],
    ['/info/contact/', '/about'],
    ['/profile', '/about'],
    ['/profile/', '/about'],
  ] as const) {
    test(`${from} 301 到 ${to}`, () => {
      assert.deepEqual(outcome(from), {
        kind: 'redirect',
        status: 301,
        location: to,
      });
    });
  }

  test('/opensource/faq 301 跳转时保留查询参数', () => {
    assert.deepEqual(outcome('/opensource/faq?from=search'), {
      kind: 'redirect',
      status: 301,
      location: '/projects?from=search',
    });
  });

  test('/contact 301 跳转时保留查询参数', () => {
    assert.deepEqual(outcome('/contact?from=legacy'), {
      kind: 'redirect',
      status: 301,
      location: '/about?from=legacy',
    });
  });

  test('/profile 301 跳转时保留查询参数', () => {
    assert.deepEqual(outcome('/profile?from=search'), {
      kind: 'redirect',
      status: 301,
      location: '/about?from=search',
    });
  });

  for (const url of [
    '/contact.md',
    '/info/contact.md',
    '/opensource.md',
    '/opensource/faq.md',
    '/opensource/security-policy.md',
    '/opensource/mit-license.md',
    '/opensource/readme.md',
    '/opensource-xxx',
    '/contact-us',
    '/profile.md',
    '/profile-xxx',
  ]) {
    test(`${url} 不重定向，交由静态资源返回 404`, () => {
      assert.deepEqual(outcome(url), { kind: 'none' });
    });
  }

  test('无尾斜杠的页面地址不跳转', () => {
    const redirected = pages
      .filter((page) => page.path !== '/')
      .filter((page) => outcome(page.path).kind !== 'none')
      .map((page) => page.path);
    assert.deepEqual(redirected, []);
  });

  test('每个预渲染页面加尾斜杠后 301 到无尾斜杠地址', () => {
    const wrong = pages
      .filter((page) => page.path !== '/')
      .filter(
        (page) =>
          JSON.stringify(outcome(`${page.path}/`)) !==
          JSON.stringify({
            kind: 'redirect',
            status: 301,
            location: page.path,
          }),
      )
      .map((page) => page.path);
    assert.deepEqual(wrong, []);
  });

  test('带尾斜杠的地址跳转时保留查询参数', () => {
    assert.deepEqual(outcome('/office/writing/some-post/?from=x&a=1'), {
      kind: 'redirect',
      status: 301,
      location: '/office/writing/some-post?from=x&a=1',
    });
  });

  for (const url of ['/api/', '/api/health/', '/hz/e/', '/hz/i/v0/e/']) {
    test(`${url} 由 Worker 先处理，不经过 _redirects`, () => {
      assert.deepEqual(outcome(url), { kind: 'worker' });
    });
  }

  test('构建产物缺少 _redirects 时报错', () => {
    assert.deepEqual(builtRedirectsProblems(source, undefined), [
      '构建产物缺少 _redirects',
    ]);
  });

  test('构建产物与源文件不同时报错', () => {
    assert.equal(builtRedirectsProblems(source, '').length, 1);
  });

  test('parseRedirects 拒绝非 301 或 302 状态码', () => {
    assert.equal(parseRedirects('/a/ /a 303').problems.length, 1);
  });

  test('parseRedirects 接受 302', () => {
    assert.equal(parseRedirects('/en/office /office 302').problems.length, 0);
  });

  test('parseRedirects 拒绝写在占位符规则之后的静态规则', () => {
    assert.equal(
      parseRedirects('/:a/ /:a 301\n/index.html / 301').problems.length,
      1,
    );
  });
});
