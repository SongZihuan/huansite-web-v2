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

const webData = fileURLToPath(new URL('../../data', import.meta.url));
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

const projectsYaml = `owner: "SongZihuan"
projects:
  - repo: "web-301"
    name: "域名跳转服务"
    summary: "零依赖的 Go 域名级跳转。"
    category: "网络工具"
    language: "Go"
`;

const profileSource = `title: "关于小桓"
description: "对外个人介绍"
location: "广州"
identity:
  id: "A"
  title: "身份与称呼"
  items:
    - "在广州。"
experience:
  id: "B"
  title: "编程经历（只写技术经历）"
  items:
    - "2016 前期：接触 Arduino 和 C。"
techFocus:
  id: "C"
  title: "技术方向与兴趣"
  items:
    - "喜欢底层。"
values:
  id: "D"
  title: "价值观（他相信的事）"
  items:
    - "优雅胜于优化。"
methodology:
  id: "E"
  title: "方法论与做事理念"
  items:
    - "按任务拆模块。"
works:
  id: "F"
  title: "项目与作品线索"
  items:
    - "博客系统 HBlog。"
elsewhere:
  id: "G"
  title: "在别处找到他"
  items:
    - "GitHub：https://github.com/SongZihuan"
`;

const chatSource = `---
title: "前台接待员小码的背景资料与回答约束"
description: "对话上下文"
---

# 小桓背景资料

## A. 身份与称呼
- 在广州。

## B. 编程经历（只写技术经历）
- 2016 前期：接触 Arduino 和 C。

## C. 技术方向与兴趣
- 喜欢底层。

## D. 价值观（他相信的事）
- 优雅胜于优化。

## E. 方法论与做事理念
- 按任务拆模块。

## F. 项目与作品线索
- 博客系统 HBlog。

## G. 在别处找到他
- GitHub：https://github.com/SongZihuan

## H. 给小码的使用提示
- 地点只说「广州」。
`;

function tempDir(prefix: string): string {
  return mkdtempSync(join(tmpdir(), prefix));
}

function writeContentRepo(options?: {
  imageSrc?: string;
  extraFile?: { path: string; body: string };
}): string {
  const root = tempDir('huansite-content-');
  mkdirSync(join(root, 'posts/demo-post'), { recursive: true });
  mkdirSync(join(root, 'posts/draft-post'), { recursive: true });
  const image = options?.imageSrc ?? './cover.png';
  writeFileSync(
    join(root, 'posts/demo-post/index.md'),
    postSource.replace('./cover.png', image),
  );
  writeFileSync(join(root, 'posts/demo-post/cover.png'), 'png-bytes');
  writeFileSync(join(root, 'posts/draft-post/index.md'), draftSource);
  writeFileSync(join(root, 'profile.yml'), profileSource);
  writeFileSync(join(root, 'chat-context.md'), chatSource);
  writeFileSync(join(root, 'projects.yml'), projectsYaml);
  if (options?.extraFile) {
    writeFileSync(join(root, options.extraFile.path), options.extraFile.body);
  }
  return root;
}

function writeWebRoot(): string {
  const root = tempDir('huansite-web-');
  mkdirSync(join(root, 'data'), { recursive: true });
  mkdirSync(join(root, 'public'), { recursive: true });
  cpSync(join(webData, 'posts.json'), join(root, 'data/posts.json'));
  cpSync(join(webData, 'background.json'), join(root, 'data/background.json'));
  cpSync(join(webData, 'projects.json'), join(root, 'data/projects.json'));
  return root;
}

function readGenerated(webRoot: string, name: string): unknown {
  return JSON.parse(
    readFileSync(join(webRoot, 'data/.generated', name), 'utf8'),
  );
}

describe('内容仓路径解析', () => {
  test('未设置环境变量与参数时返回 undefined', () => {
    assert.equal(resolveContentDir({}, []), undefined);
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
});

describe('外部内容仓同步', () => {
  test('生成 posts.json 的第一篇 slug 是 demo-post', () => {
    const webRoot = writeWebRoot();
    syncContent({ webRoot, contentDir: writeContentRepo() });
    const posts = readGenerated(webRoot, 'posts.json') as {
      posts: { slug: string }[];
    };
    assert.equal(posts.posts[0]?.slug, 'demo-post');
  });

  test('draft: true 的文章不进入生成的 posts.json', () => {
    const webRoot = writeWebRoot();
    syncContent({ webRoot, contentDir: writeContentRepo() });
    const posts = readGenerated(webRoot, 'posts.json') as {
      posts: { slug: string }[];
    };
    assert.deepEqual(
      posts.posts.map((post) => post.slug),
      ['demo-post'],
    );
  });

  test('相对配图复制到 public/writing/demo-post/cover.png', () => {
    const webRoot = writeWebRoot();
    syncContent({ webRoot, contentDir: writeContentRepo() });
    assert.equal(
      readFileSync(join(webRoot, 'public/writing/demo-post/cover.png'), 'utf8'),
      'png-bytes',
    );
  });

  test('同步后仍保留 git 跟踪的 data/posts.json', () => {
    const webRoot = writeWebRoot();
    const before = readFileSync(join(webRoot, 'data/posts.json'), 'utf8');
    syncContent({ webRoot, contentDir: writeContentRepo() });
    assert.equal(
      readFileSync(join(webRoot, 'data/posts.json'), 'utf8'),
      before,
    );
  });

  test('配图路径含 .. 时抛出路径越界', () => {
    const webRoot = writeWebRoot();
    const contentDir = writeContentRepo({
      imageSrc: '../secret.png',
      extraFile: { path: 'posts/secret.png', body: 'nope' },
    });
    assert.throws(() => syncContent({ webRoot, contentDir }), /配图路径越界/);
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
    assert.throws(() => syncContent({ webRoot, contentDir }), /配图路径越界/);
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
    syncContent({ webRoot, contentDir });
    const posts = readGenerated(webRoot, 'posts.json') as {
      posts: { slug: string }[];
    };
    assert.equal(posts.posts[0]?.slug, 'demo-post');
  });

  test('生成 profile.json 的 location 是 广州', () => {
    const webRoot = writeWebRoot();
    syncContent({ webRoot, contentDir: writeContentRepo() });
    const profile = readGenerated(webRoot, 'profile.json') as {
      location: string;
    };
    assert.equal(profile.location, '广州');
  });
});

describe('快照回退模式', () => {
  test('未指定内容仓时生成 posts.json 含 indie-developer-agent', () => {
    const webRoot = writeWebRoot();
    syncContent({ webRoot });
    const posts = readGenerated(webRoot, 'posts.json') as {
      posts: { slug: string }[];
    };
    assert.equal(
      posts.posts.some((post) => post.slug === 'indie-developer-agent'),
      true,
    );
  });

  test('快照回退生成的文章含 markdown 字段', () => {
    const webRoot = writeWebRoot();
    syncContent({ webRoot });
    const posts = readGenerated(webRoot, 'posts.json') as {
      posts: { sections: { markdown: string }[] }[];
    };
    assert.equal(typeof posts.posts[0]?.sections[0]?.markdown, 'string');
  });

  test('快照回退生成 profile.json 的 location 是 广州', () => {
    const webRoot = writeWebRoot();
    syncContent({ webRoot });
    const profile = readGenerated(webRoot, 'profile.json') as {
      location: string;
    };
    assert.equal(profile.location, '广州');
  });

  test('快照回退生成的 profile.json 不含 H 段聊天约束', () => {
    const webRoot = writeWebRoot();
    syncContent({ webRoot });
    const profile = readGenerated(webRoot, 'profile.json') as {
      elsewhere: { items: string[] };
    };
    assert.equal(
      profile.elsewhere.items.some((item) => item.includes('地点只说')),
      false,
    );
  });

  test('快照回退生成的 chat-context.json 含 ## H.', () => {
    const webRoot = writeWebRoot();
    syncContent({ webRoot });
    const chat = readGenerated(webRoot, 'chat-context.json') as {
      body: string;
    };
    assert.equal(chat.body.includes('## H.'), true);
  });

  test('快照回退不改写 data/background.json', () => {
    const webRoot = writeWebRoot();
    const before = readFileSync(join(webRoot, 'data/background.json'), 'utf8');
    syncContent({ webRoot });
    assert.equal(
      readFileSync(join(webRoot, 'data/background.json'), 'utf8'),
      before,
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
      syncContent({ webRoot: ${JSON.stringify(webRoot)} });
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
      posts.posts.some((post) => post.slug === 'indie-developer-agent'),
      true,
    );
  });

  test('同步开始时清掉残留的 generated 临时目录', () => {
    const webRoot = writeWebRoot();
    mkdirSync(join(webRoot, 'data/.generated.leftover.tmp'), {
      recursive: true,
    });
    writeFileSync(join(webRoot, 'data/.generated.leftover.tmp/x'), 'x');
    syncContent({ webRoot });
    assert.equal(
      existsSync(join(webRoot, 'data/.generated.leftover.tmp')),
      false,
    );
  });
});

describe('显式内容仓配置错误', () => {
  test('目录不存在时抛出内容仓目录不存在', () => {
    const webRoot = writeWebRoot();
    assert.throws(
      () =>
        syncContent({
          webRoot,
          contentDir: join(webRoot, 'missing-content'),
        }),
      /内容仓目录不存在/,
    );
  });

  test('缺少 profile.yml 时抛出 profile.yml 不存在', () => {
    const webRoot = writeWebRoot();
    const contentDir = writeContentRepo();
    writeFileSync(join(contentDir, 'projects.yml'), projectsYaml);
    rmSync(join(contentDir, 'profile.yml'));
    assert.throws(
      () => syncContent({ webRoot, contentDir }),
      /profile.yml 不存在/,
    );
  });
});
