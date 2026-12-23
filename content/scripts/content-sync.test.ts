import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { resolveContentDir, syncContent } from './content-sync.ts';

const repoRoot = fileURLToPath(new URL('../..', import.meta.url));
const sampleContent = join(repoRoot, 'tests/fixtures/sample-content');
const postSource = `---
slug: "demo-post"
title: "示例文章"
publishedAt: "2026-11-25"
description: "可见摘要"
metaDescription: "长描述"
shortDescription: "短描述"
draft: false
---

导语第一段。

## 死扣代码边界 {#demo-post-2}

正文段落。

![封面](./cover.png)
`;

const draftSource = postSource
  .replace('slug: "demo-post"', 'slug: "draft-post"')
  .replace('draft: false', 'draft: true');

function tempDir(prefix: string): string {
  return mkdtempSync(join(tmpdir(), prefix));
}

function writeContentRepo(options?: {
  imageSrc?: string;
  extraFile?: { path: string; body: string };
}): string {
  const root = tempDir('huansite-content-');
  cpSync(sampleContent, root, { recursive: true });
  mkdirSync(join(root, 'posts/demo-post'), { recursive: true });
  mkdirSync(join(root, 'posts/draft-post'), { recursive: true });
  const image = options?.imageSrc ?? './cover.png';
  writeFileSync(
    join(root, 'posts/demo-post/index.md'),
    postSource.replace('./cover.png', image),
  );
  writeFileSync(join(root, 'posts/demo-post/cover.png'), 'png-bytes');
  writeFileSync(join(root, 'posts/draft-post/index.md'), draftSource);
  if (options?.extraFile) {
    writeFileSync(join(root, options.extraFile.path), options.extraFile.body);
  }
  return root;
}

function writeWebRoot(): string {
  const root = tempDir('huansite-web-');
  mkdirSync(join(root, 'public'), { recursive: true });
  return root;
}

function generatedDir(webRoot: string): string {
  return join(webRoot, 'content-generated');
}

function syncSample(
  webRoot: string,
  contentDir: string,
): ReturnType<typeof syncContent> {
  return syncContent({
    webRoot,
    contentDir,
    generatedDir: generatedDir(webRoot),
  });
}

function readGenerated(webRoot: string, name: string): unknown {
  return JSON.parse(readFileSync(join(generatedDir(webRoot), name), 'utf8'));
}

describe('内容仓路径解析', () => {
  test('未设置环境变量与参数时抛出未设置 HUANSITE_CONTENT_DIR', () => {
    assert.throws(
      () => resolveContentDir({}, []),
      /未设置 HUANSITE_CONTENT_DIR/,
    );
  });

  test('--content-dir 优先于 HUANSITE_CONTENT_DIR', () => {
    assert.equal(
      resolveContentDir({ HUANSITE_CONTENT_DIR: '/from-env' }, [
        '--content-dir',
        '/from-flag',
      ]),
      '/from-flag',
    );
  });

  test('相对路径按仓库根目录解析为绝对路径', () => {
    assert.equal(
      resolveContentDir(
        { HUANSITE_CONTENT_DIR: 'tests/fixtures/sample-content' },
        [],
      ),
      sampleContent,
    );
  });
});

describe('外部内容仓同步', () => {
  test('生成 posts.json 的文章 slug 含 demo-post', () => {
    const webRoot = writeWebRoot();
    syncSample(webRoot, writeContentRepo());
    const posts = readGenerated(webRoot, 'posts.json') as {
      posts: { slug: string }[];
    };
    assert.equal(
      posts.posts.some((post) => post.slug === 'demo-post'),
      true,
    );
  });

  test('draft: true 的文章不进入生成的 posts.json', () => {
    const webRoot = writeWebRoot();
    syncSample(webRoot, writeContentRepo());
    const posts = readGenerated(webRoot, 'posts.json') as {
      posts: { slug: string }[];
    };
    assert.equal(
      posts.posts.some((post) => post.slug === 'draft-post'),
      false,
    );
  });

  test('相对配图复制到 public/writing/demo-post/cover.png', () => {
    const webRoot = writeWebRoot();
    syncSample(webRoot, writeContentRepo());
    assert.equal(
      readFileSync(join(webRoot, 'public/writing/demo-post/cover.png'), 'utf8'),
      'png-bytes',
    );
  });

  test('配图路径含 .. 时抛出路径越界', () => {
    const webRoot = writeWebRoot();
    const contentDir = writeContentRepo({
      imageSrc: '../secret.png',
      extraFile: { path: 'posts/secret.png', body: 'nope' },
    });
    assert.throws(() => syncSample(webRoot, contentDir), /配图路径越界/);
  });

  test('frontmatter 中的未闭合围栏不能掩盖正文 ../secret.png', () => {
    const webRoot = writeWebRoot();
    const contentDir = writeContentRepo({
      extraFile: { path: 'posts/secret.png', body: 'nope' },
    });
    writeFileSync(
      join(contentDir, 'posts/demo-post/index.md'),
      postSource
        .replace('description: "可见摘要"', 'description: |\n  ```')
        .replace('![封面](./cover.png)', '![秘密](../secret.png)'),
    );
    assert.throws(() => syncSample(webRoot, contentDir), /配图路径越界/);
  });

  test('代码围栏内的 ../example.png 不触发路径越界', () => {
    const webRoot = writeWebRoot();
    const contentDir = writeContentRepo();
    writeFileSync(
      join(contentDir, 'posts/demo-post/index.md'),
      postSource.replace(
        '正文段落。',
        '正文段落。\n\n```md\n![示例](../example.png)\n```',
      ),
    );
    syncSample(webRoot, contentDir);
    const posts = readGenerated(webRoot, 'posts.json') as {
      posts: { slug: string }[];
    };
    assert.equal(
      posts.posts.some((post) => post.slug === 'demo-post'),
      true,
    );
  });

  test('生成 profile.json 的 person.location 与内容仓一致', () => {
    const webRoot = writeWebRoot();
    const contentDir = writeContentRepo();
    syncSample(webRoot, contentDir);
    const profile = readGenerated(webRoot, 'profile.json') as {
      person: { location: string };
    };
    assert.equal(profile.person.location, '示例城');
  });

  test('生成 codehuan.json 的 name 与内容仓一致', () => {
    const webRoot = writeWebRoot();
    syncSample(webRoot, writeContentRepo());
    const codehuan = readGenerated(webRoot, 'codehuan.json') as {
      name: string;
    };
    assert.equal(codehuan.name, '示例空间');
  });

  test('生成 chat-persona.json 的 name 与内容仓一致', () => {
    const webRoot = writeWebRoot();
    syncSample(webRoot, writeContentRepo());
    const persona = readGenerated(webRoot, 'chat-persona.json') as {
      name: string;
    };
    assert.equal(persona.name, '小样助手');
  });

  test('生成 chat-context.json 的正文来自 chat/context.md', () => {
    const webRoot = writeWebRoot();
    const contentDir = writeContentRepo();
    writeFileSync(
      join(contentDir, 'chat-context.md'),
      `---
title: "旧对话补充"
description: "旧文件"
---

旧根目录正文不应被读取。
`,
    );
    syncSample(webRoot, contentDir);
    const context = readGenerated(webRoot, 'chat-context.json') as {
      body: string;
    };
    assert.equal(context.body.includes('示例对话补充资料'), true);
    assert.equal(context.body.includes('旧根目录正文不应被读取'), false);
  });

  test('示例内容仓同步后 sample-article 的 featured 是 true', () => {
    const webRoot = writeWebRoot();
    syncSample(webRoot, sampleContent);
    const posts = readGenerated(webRoot, 'posts.json') as {
      posts: { slug: string; featured: boolean }[];
    };
    assert.equal(
      posts.posts.find((post) => post.slug === 'sample-article')?.featured,
      true,
    );
  });

  test('内容仓没有 stats 目录时仍写出 github.json', () => {
    const webRoot = writeWebRoot();
    const contentDir = writeContentRepo();
    rmSync(join(contentDir, 'stats'), { recursive: true, force: true });
    syncSample(webRoot, contentDir);
    const github = readGenerated(webRoot, 'github.json') as { version: number };
    assert.equal(github.version, 1);
  });

  test('内容仓没有 stats/github.json 时 github.json 的 contributions 是 null', () => {
    const webRoot = writeWebRoot();
    const contentDir = writeContentRepo();
    rmSync(join(contentDir, 'stats'), { recursive: true, force: true });
    syncSample(webRoot, contentDir);
    const github = readGenerated(webRoot, 'github.json') as {
      contributions: unknown;
    };
    assert.equal(github.contributions, null);
  });

  test('内容仓没有 stats 目录时 github.json 的 repos 是空对象', () => {
    const webRoot = writeWebRoot();
    const contentDir = writeContentRepo();
    rmSync(join(contentDir, 'stats'), { recursive: true, force: true });
    syncSample(webRoot, contentDir);
    const github = readGenerated(webRoot, 'github.json') as {
      repos: Record<string, unknown>;
    };
    assert.deepEqual(github.repos, {});
  });

  test('同步后不生成 x.json', () => {
    const webRoot = writeWebRoot();
    syncSample(webRoot, writeContentRepo());
    assert.equal(existsSync(join(generatedDir(webRoot), 'x.json')), false);
  });
});

describe('双语内容仓同步', () => {
  test('示例内容仓同步后 en.json 的 profile.person.location 是 Sample City', () => {
    const webRoot = writeWebRoot();
    syncSample(webRoot, sampleContent);
    const english = readGenerated(webRoot, 'en.json') as {
      profile: { person: { location: string } } | null;
    };
    assert.equal(english.profile?.person.location, 'Sample City');
  });

  test('示例内容仓同步后 en.json 的 posts 含 sample-article', () => {
    const webRoot = writeWebRoot();
    syncSample(webRoot, sampleContent);
    const english = readGenerated(webRoot, 'en.json') as {
      posts: { slug: string }[];
    };
    assert.equal(
      english.posts.some((post) => post.slug === 'sample-article'),
      true,
    );
  });

  test('示例内容仓同步后 sample-article 英文 tips 去掉空白项', () => {
    const webRoot = writeWebRoot();
    syncSample(webRoot, sampleContent);
    const english = readGenerated(webRoot, 'en.json') as {
      posts: { slug: string; tips?: string[] }[];
    };
    assert.deepEqual(
      english.posts.find((post) => post.slug === 'sample-article')?.tips,
      ['This sample article describes the local workflow.'],
    );
  });

  test('示例内容仓同步后 sample-article 的 aiTranslated 是 true', () => {
    const webRoot = writeWebRoot();
    syncSample(webRoot, sampleContent);
    const english = readGenerated(webRoot, 'en.json') as {
      posts: { slug: string; aiTranslated?: boolean }[];
    };
    assert.equal(
      english.posts.find((post) => post.slug === 'sample-article')
        ?.aiTranslated,
      true,
    );
  });

  test('示例内容仓同步后 posts.json 的 sample-article enAvailable 是 true', () => {
    const webRoot = writeWebRoot();
    syncSample(webRoot, sampleContent);
    const posts = readGenerated(webRoot, 'posts.json') as {
      posts: { slug: string; enAvailable: boolean }[];
    };
    assert.equal(
      posts.posts.find((post) => post.slug === 'sample-article')?.enAvailable,
      true,
    );
  });

  test('示例内容仓同步后 en.json 的 codehuan.name 是 Sample Space', () => {
    const webRoot = writeWebRoot();
    syncSample(webRoot, sampleContent);
    const english = readGenerated(webRoot, 'en.json') as {
      codehuan: { name: string } | null;
    };
    assert.equal(english.codehuan?.name, 'Sample Space');
  });

  test('仅有中文内容仓时同步不抛错', () => {
    const webRoot = writeWebRoot();
    const contentDir = writeContentRepo();
    rmSync(join(contentDir, 'en'), { recursive: true, force: true });
    rmSync(join(contentDir, 'posts/sample-article/index.en.md'), {
      force: true,
    });
    syncSample(webRoot, contentDir);
    const posts = readGenerated(webRoot, 'posts.json') as {
      posts: { slug: string }[];
    };
    assert.equal(
      posts.posts.some((post) => post.slug === 'sample-article'),
      true,
    );
  });

  test('仅有中文内容仓时 en.json 的 profile 是 null', () => {
    const webRoot = writeWebRoot();
    const contentDir = writeContentRepo();
    rmSync(join(contentDir, 'en'), { recursive: true, force: true });
    rmSync(join(contentDir, 'posts/sample-article/index.en.md'), {
      force: true,
    });
    syncSample(webRoot, contentDir);
    const english = readGenerated(webRoot, 'en.json') as {
      profile: unknown;
    };
    assert.equal(english.profile, null);
  });

  test('仅有中文内容仓时 missingPosts 含 sample-article', () => {
    const webRoot = writeWebRoot();
    const contentDir = writeContentRepo();
    rmSync(join(contentDir, 'en'), { recursive: true, force: true });
    rmSync(join(contentDir, 'posts/sample-article/index.en.md'), {
      force: true,
    });
    syncSample(webRoot, contentDir);
    const english = readGenerated(webRoot, 'en.json') as {
      missingPosts: string[];
    };
    assert.equal(english.missingPosts.includes('sample-article'), true);
  });

  test('仅有中文内容仓时 posts.json 的 sample-article enAvailable 是 false', () => {
    const webRoot = writeWebRoot();
    const contentDir = writeContentRepo();
    rmSync(join(contentDir, 'en'), { recursive: true, force: true });
    rmSync(join(contentDir, 'posts/sample-article/index.en.md'), {
      force: true,
    });
    syncSample(webRoot, contentDir);
    const posts = readGenerated(webRoot, 'posts.json') as {
      posts: { slug: string; enAvailable: boolean }[];
    };
    assert.equal(
      posts.posts.find((post) => post.slug === 'sample-article')?.enAvailable,
      false,
    );
  });

  test('en/profile.yml 无法解析时同步失败', () => {
    const webRoot = writeWebRoot();
    const contentDir = writeContentRepo();
    writeFileSync(join(contentDir, 'en/profile.yml'), 'person: [\n');
    assert.throws(
      () => syncSample(webRoot, contentDir),
      /profile.yml 无法解析/,
    );
  });
});

describe('并发内容同步', () => {
  test('两个同步进程同时完成后 posts.json 仍可解析', async () => {
    const webRoot = writeWebRoot();
    const script = `
      import { syncContent } from ${JSON.stringify(
        new URL('./content-sync.ts', import.meta.url).href,
      )};
      syncContent({
        webRoot: ${JSON.stringify(webRoot)},
        contentDir: ${JSON.stringify(sampleContent)},
        generatedDir: ${JSON.stringify(generatedDir(webRoot))},
      });
    `;
    const run = () =>
      new Promise<void>((resolve, reject) => {
        const child = spawn(
          process.execPath,
          ['--experimental-strip-types', '--input-type=module', '-e', script],
          { stdio: 'pipe' },
        );
        child.on('exit', (code) =>
          code === 0 ? resolve() : reject(new Error(`sync exit ${code}`)),
        );
      });
    await Promise.all([run(), run()]);
    const posts = readGenerated(webRoot, 'posts.json') as {
      posts: { slug: string }[];
    };
    assert.equal(
      posts.posts.some((post) => post.slug === 'sample-article'),
      true,
    );
  });

  test('同步开始时清掉残留的 generated 临时目录', () => {
    const webRoot = writeWebRoot();
    mkdirSync(join(webRoot, 'content-generated.leftover.tmp'), {
      recursive: true,
    });
    writeFileSync(join(webRoot, 'content-generated.leftover.tmp/x'), 'x');
    syncSample(webRoot, sampleContent);
    assert.equal(
      existsSync(join(webRoot, 'content-generated.leftover.tmp')),
      false,
    );
  });
});

describe('显式内容仓配置错误', () => {
  test('目录不存在时抛出内容仓目录不存在', () => {
    const webRoot = writeWebRoot();
    assert.throws(
      () => syncSample(webRoot, join(webRoot, 'missing-content')),
      /内容仓目录不存在/,
    );
  });

  test('缺少 profile.yml 时抛出 profile.yml 不存在', () => {
    const webRoot = writeWebRoot();
    const contentDir = writeContentRepo();
    rmSync(join(contentDir, 'profile.yml'));
    assert.throws(() => syncSample(webRoot, contentDir), /profile.yml 不存在/);
  });

  test('缺少 chat/persona.yml 时抛出 chat/persona.yml 不存在', () => {
    const webRoot = writeWebRoot();
    const contentDir = writeContentRepo();
    rmSync(join(contentDir, 'chat/persona.yml'));
    assert.throws(
      () => syncSample(webRoot, contentDir),
      /chat\/persona.yml 不存在/,
    );
  });

  test('仅有根目录 chat-context.md 时抛出 chat/context.md 不存在', () => {
    const webRoot = writeWebRoot();
    const contentDir = writeContentRepo();
    rmSync(join(contentDir, 'chat/context.md'));
    writeFileSync(
      join(contentDir, 'chat-context.md'),
      `---
title: "旧对话补充"
description: "旧文件"
---

旧根目录正文。
`,
    );
    assert.throws(
      () => syncSample(webRoot, contentDir),
      /chat\/context.md 不存在/,
    );
  });

  test('未设置 HUANSITE_CONTENT_DIR 时同步脚本以非 0 退出', async () => {
    const script = fileURLToPath(new URL('./sync-content.ts', import.meta.url));
    const result = await new Promise<{
      code: number | null;
      stderr: string;
    }>((resolve, reject) => {
      const child = spawn(process.execPath, [script], {
        env: { ...process.env, HUANSITE_CONTENT_DIR: '' },
        stdio: ['ignore', 'pipe', 'pipe'],
      });
      let stderr = '';
      child.stderr.on('data', (chunk) => {
        stderr += String(chunk);
      });
      child.on('error', reject);
      child.on('exit', (code) => resolve({ code, stderr }));
    });
    assert.equal(result.code === 0, false);
    assert.equal(result.stderr.includes('未设置 HUANSITE_CONTENT_DIR'), true);
  });
});
