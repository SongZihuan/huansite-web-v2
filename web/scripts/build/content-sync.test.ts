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

const webRootDir = fileURLToPath(new URL('../..', import.meta.url));
const webData = join(webRootDir, 'data');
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

const profileSource = `person:
  legalName: "宋子桓"
  nickname: "小桓"
  role: "独立开发者兼开源程序员"
  location: "广州"
bio:
  intro: "在广州。"
  focus: "喜欢底层。"
timeline:
  - period: "2016 前期"
    summary: "接触 Arduino 和 C。"
values:
  - title: "优雅胜于优化"
    detail: "先写清楚。"
accounts:
  email:
    value: songzh0630@gmail.com
    link: mailto:songzh0630@gmail.com
  github:
    value: SongZihuan
    link: https://github.com/SongZihuan
  x:
    value: "@songzihuan0630"
    link: "https://x.com/songzihuan0630"
`;

const chatSource = `---
title: "AI 助手的对话补充口径与回答约束"
description: "对话上下文"
---

# 小桓对话补充资料

## 给小码的使用提示
- 地点只说「广州」。
`;

const codehuanSource = `name: "代码小桓"
type: "数字空间"
owner: "宋子桓（小桓）"
location: "广州"
intro: "数字空间。"
receptionist:
  name: "小码"
  role: "前台接待员"
  intro: "接待访客。"
licensing:
  articles: "CC BY 4.0"
  code: "以各仓库 LICENSE 为准"
contacts:
  items:
    - name: "邮箱"
      value: "songzh0630@gmail.com"
      link: "mailto:songzh0630@gmail.com"
  tips: "请发邮件。"
  impersonationNote: "未列出的账号非本人。"
announcements: []
quickLinks: []
headerLinks: []
footerLinks: []
`;

const businessSource = `businesses:
  - id: "invest-path-sim"
    name: "投资路径模拟器"
    tagline: "算清投入"
    url: "https://invest.song-zh.com"
    status: "已上线"
    tags:
      - "投资工具"
`;

const websiteSource = `song-zh.com:
  copyright:
    name: "宋子桓"
    startYear: 2025
  filing:
    icp:
      number: "粤ICP备2022108417号"
      url: "https://beian.miit.gov.cn/"
    publicSecurity:
      number: "粤公网安备44011402000783号"
      url: "https://beian.mps.gov.cn/#/query/webSearch?code=44011402000783"
`;

const githubStats = `{
  "version": 1,
  "generatedAt": "2026-12-08T00:18:16.262Z",
  "contributions": { "total": 0, "days": [{ "date": "2026-12-07", "count": 0 }] },
  "repos": {}
}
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
  writeFileSync(join(root, 'codehuan.yml'), codehuanSource);
  writeFileSync(join(root, 'business.yml'), businessSource);
  writeFileSync(join(root, 'website.yml'), websiteSource);
  writeFileSync(join(root, 'chat-context.md'), chatSource);
  writeFileSync(join(root, 'projects.yml'), projectsYaml);
  mkdirSync(join(root, 'stats'), { recursive: true });
  writeFileSync(join(root, 'stats/github.json'), githubStats);
  writeFileSync(
    join(root, 'stats/x.json'),
    '{"handle":"songzihuan0630","followers":95,"asOf":"2026-12-07"}\n',
  );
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
  cpSync(join(webData, 'social.json'), join(root, 'data/social.json'));
  cpSync(
    join(webData, 'github-snapshot.json'),
    join(root, 'data/github-snapshot.json'),
  );
  cpSync(join(webRootDir, 'config.json'), join(root, 'config.json'));
  cpSync(join(webRootDir, 'businesses.json'), join(root, 'businesses.json'));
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

  test('生成 profile.json 的 person.location 是 广州', () => {
    const webRoot = writeWebRoot();
    syncContent({ webRoot, contentDir: writeContentRepo() });
    const profile = readGenerated(webRoot, 'profile.json') as {
      person: { location: string };
    };
    assert.equal(profile.person.location, '广州');
  });

  test('生成 codehuan.json 的 name 是 代码小桓', () => {
    const webRoot = writeWebRoot();
    syncContent({ webRoot, contentDir: writeContentRepo() });
    const codehuan = readGenerated(webRoot, 'codehuan.json') as {
      name: string;
    };
    assert.equal(codehuan.name, '代码小桓');
  });

  test('生成 posts.json 的第一篇 featured 是 false', () => {
    const webRoot = writeWebRoot();
    syncContent({ webRoot, contentDir: writeContentRepo() });
    const posts = readGenerated(webRoot, 'posts.json') as {
      posts: { featured: boolean }[];
    };
    assert.equal(posts.posts[0]?.featured, false);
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

  test('快照回退生成 profile.json 的 person.location 是 广州', () => {
    const webRoot = writeWebRoot();
    syncContent({ webRoot });
    const profile = readGenerated(webRoot, 'profile.json') as {
      person: { location: string };
    };
    assert.equal(profile.person.location, '广州');
  });

  test('快照回退生成的 profile.json 不含对话约束', () => {
    const webRoot = writeWebRoot();
    syncContent({ webRoot });
    const text = JSON.stringify(readGenerated(webRoot, 'profile.json'));
    assert.equal(text.includes('地点只说'), false);
  });

  test('快照回退生成的价值观标题含 允许带着不完善先上线', () => {
    const webRoot = writeWebRoot();
    syncContent({ webRoot });
    const profile = readGenerated(webRoot, 'profile.json') as {
      values: { title: string }[];
    };
    assert.equal(
      profile.values.some((item) => item.title === '允许带着不完善先上线'),
      true,
    );
  });

  test('快照回退生成的价值观只有 4 条精选', () => {
    const webRoot = writeWebRoot();
    syncContent({ webRoot });
    const profile = readGenerated(webRoot, 'profile.json') as {
      values: { title: string; detail: string }[];
    };
    assert.equal(profile.values.length, 4);
  });

  test('快照回退生成的价值观不含 内容开放共享', () => {
    const webRoot = writeWebRoot();
    syncContent({ webRoot });
    const profile = readGenerated(webRoot, 'profile.json') as {
      values: { title: string }[];
    };
    assert.equal(
      profile.values.some((item) => item.title === '内容开放共享'),
      false,
    );
  });

  test('快照回退生成的每条价值观 detail 与 title 不同', () => {
    const webRoot = writeWebRoot();
    syncContent({ webRoot });
    const profile = readGenerated(webRoot, 'profile.json') as {
      values: { title: string; detail: string }[];
    };
    assert.equal(
      profile.values.every(
        (item) => item.detail.trim() && item.detail !== item.title,
      ),
      true,
    );
  });

  test('快照回退生成 codehuan.json 的 quickLinks 含 /about', () => {
    const webRoot = writeWebRoot();
    syncContent({ webRoot });
    const codehuan = readGenerated(webRoot, 'codehuan.json') as {
      quickLinks: { url: string }[];
    };
    assert.equal(
      codehuan.quickLinks.some((item) => item.url === '/about'),
      true,
    );
  });

  test('快照回退生成 website.json 的 startYear 是 2025', () => {
    const webRoot = writeWebRoot();
    syncContent({ webRoot });
    const website = readGenerated(webRoot, 'website.json') as {
      'song-zh.com': { copyright: { startYear: number } };
    };
    assert.equal(website['song-zh.com']?.copyright.startYear, 2025);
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
