import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import {
  collectRelativeImages,
  parseBusiness,
  parseChatContext,
  parseCodehuan,
  parseGithubStats,
  parsePost,
  parseProfile,
  parseProjectsYaml,
  parsePublishedPosts,
  parseWebsite,
  parseXStats,
} from './content-parser.ts';

const fence = '```';
const postSource = `---
slug: "demo-post"
title: "示例文章"
publishedAt: "2026-11-25"
updatedAt: "2026-11-30"
description: "可见摘要"
seoTitle: "示例文章完整标题"
metaDescription: "长描述"
shortDescription: "短描述"
tags:
  - "agent"
  - "写作"
draft: false
---

导语第一段。

## 死扣代码边界 {#demo-post-2}

正文段落。

![封面](./cover.png)
![远程](https://example.test/a.png)

### 细节 {#demo-post-2-1}

1. 第一项
2. 第二项

${fence}ts
## 这不是标题 {#ignored}
const n = 1;
${fence}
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

describe('内容仓文章解析', () => {
  test('frontmatter 的 title 解析为 示例文章', () => {
    assert.equal(parsePost(postSource).title, '示例文章');
  });

  test('frontmatter 的 publishedAt 解析为 2026-11-25', () => {
    assert.equal(parsePost(postSource).publishedAt, '2026-11-25');
  });

  test('frontmatter 的 updatedAt 解析为 2026-11-30', () => {
    assert.equal(parsePost(postSource).updatedAt, '2026-11-30');
  });

  test('frontmatter 的 tags 解析为 agent 与 写作', () => {
    assert.deepEqual(parsePost(postSource).tags, ['agent', '写作']);
  });

  test('frontmatter 的 seoTitle 解析为 示例文章完整标题', () => {
    assert.equal(parsePost(postSource).seoTitle, '示例文章完整标题');
  });

  test('未写 featured 时 featured 是 false', () => {
    assert.equal(parsePost(postSource).featured, false);
  });

  test('featured: true 时 featured 是 true', () => {
    assert.equal(
      parsePost(
        postSource.replace('draft: false', 'draft: false\nfeatured: true'),
      ).featured,
      true,
    );
  });

  test('draft: true 的文章不进入 parsePublishedPosts 结果', () => {
    const published = parsePublishedPosts([
      { slug: 'demo-post', source: postSource },
      { slug: 'draft-post', source: draftSource },
    ]);
    assert.deepEqual(
      published.map((post) => post.slug),
      ['demo-post'],
    );
  });

  test('## 标题文本去掉末尾 {#demo-post-2}', () => {
    assert.equal(parsePost(postSource).sections[0]?.heading, '死扣代码边界');
  });

  test('## 标题保留锚点 id demo-post-2', () => {
    assert.equal(parsePost(postSource).sections[0]?.id, 'demo-post-2');
  });

  test('### 标题保留锚点 id demo-post-2-1', () => {
    assert.equal(
      parsePost(postSource).sections[0]?.subsections?.[0]?.id,
      'demo-post-2-1',
    );
  });

  test('第一个 ## 之前的段落进入 lead', () => {
    assert.equal(parsePost(postSource).lead, '导语第一段。');
  });

  test('相对配图 ./cover.png 进入 images', () => {
    assert.deepEqual(parsePost(postSource).images, ['./cover.png']);
  });

  test('https 配图不进入相对配图列表', () => {
    assert.equal(
      collectRelativeImages('![远程](https://example.test/a.png)').length,
      0,
    );
  });

  test('代码块内的 ## 行不拆成新分节', () => {
    assert.equal(parsePost(postSource).sections.length, 1);
  });

  test('波浪线代码块内的 ## 行不拆成新分节', () => {
    const source = postSource.replace(
      `${fence}ts\n## 这不是标题 {#ignored}\nconst n = 1;\n${fence}`,
      `~~~md\n## 这不是标题\n~~~`,
    );
    assert.equal(parsePost(source).sections.length, 1);
  });

  test('代码块内的相对配图不进入 images', () => {
    const source = postSource.replace(
      '![封面](./cover.png)',
      `${fence}md\n![示例](./example.png)\n${fence}\n\n![封面](./cover.png)`,
    );
    assert.deepEqual(parsePost(source).images, ['./cover.png']);
  });

  test('分节首行缩进代码保留四个空格', () => {
    const source = postSource.replace('正文段落。', '    const n = 1;');
    assert.equal(
      parsePost(source).sections[0]?.markdown.startsWith('    const n = 1;'),
      true,
    );
  });

  test('缺少 title 时抛出 文章 缺少 title', () => {
    assert.throws(
      () => parsePost(postSource.replace('title: "示例文章"\n', '')),
      /文章 缺少 title/,
    );
  });

  test('slug 与目录名不一致时抛出错误', () => {
    assert.throws(
      () => parsePost(postSource, 'other-slug'),
      /文章 slug 与目录名不一致/,
    );
  });
});

describe('内容仓 projects.yml', () => {
  test('owner 解析为 SongZihuan', () => {
    assert.equal(parseProjectsYaml(projectsYaml).owner, 'SongZihuan');
  });

  test('第一项 repo 解析为 web-301', () => {
    assert.equal(parseProjectsYaml(projectsYaml).projects[0]?.repo, 'web-301');
  });

  test('未写 featured 时 featured 是 false', () => {
    assert.equal(parseProjectsYaml(projectsYaml).projects[0]?.featured, false);
  });

  test('缺少 repo 时抛出错误', () => {
    assert.throws(
      () =>
        parseProjectsYaml(`owner: "SongZihuan"
projects:
  - name: "域名跳转服务"
    summary: "一句话"
    category: "网络工具"
`),
      /缺少 repo/,
    );
  });

  test('YAML 无法解析时抛出 projects.yml 无法解析', () => {
    assert.throws(
      () => parseProjectsYaml('owner: [\n'),
      /projects.yml 无法解析/,
    );
  });

  test('repo 含非法字符时抛出错误', () => {
    assert.throws(
      () => parseProjectsYaml(projectsYaml.replace('web-301', 'web/301')),
      /repo 只能含字母、数字/,
    );
  });

  test('项目含未知字段时抛出错误', () => {
    assert.throws(
      () => parseProjectsYaml(`${projectsYaml}    extra: "no"\n`),
      /含未知字段 extra/,
    );
  });
});

describe('内容仓 profile.yml 与 chat-context.md', () => {
  test('profile.yml 的 person.location 解析为 广州', () => {
    assert.equal(parseProfile(profileSource).person.location, '广州');
  });

  test('profile.yml 的 accounts.github.value 解析为 SongZihuan', () => {
    assert.equal(
      parseProfile(profileSource).accounts.github.value,
      'SongZihuan',
    );
  });

  test('profile.yml 缺少 location 时抛出错误', () => {
    assert.throws(
      () => parseProfile(profileSource.replace('  location: "广州"\n', '')),
      /缺少 location/,
    );
  });

  test('profile.yml 含未知字段 licensing 时抛出错误', () => {
    assert.throws(
      () =>
        parseProfile(`${profileSource}licensing:\n  articles: "CC BY 4.0"\n`),
      /含未知字段 licensing/,
    );
  });

  test('profile.yml 的 timeline 为空时抛出错误', () => {
    assert.throws(
      () =>
        parseProfile(
          profileSource.replace(
            'timeline:\n  - period: "2016 前期"\n    summary: "接触 Arduino 和 C。"\n',
            'timeline: []\n',
          ),
        ),
      /timeline 至少 1 条/,
    );
  });

  test('chat-context.md 正文包含地点只说「广州」', () => {
    assert.equal(
      parseChatContext(chatSource).body.includes('地点只说「广州」'),
      true,
    );
  });

  test('chat-context.md 正文为空时抛出错误', () => {
    assert.throws(
      () =>
        parseChatContext(`---
title: "对话"
description: "上下文"
---
`),
      /正文不能为空/,
    );
  });

  test('profile.yml 无法解析时抛出错误', () => {
    assert.throws(() => parseProfile('person: [\n'), /profile.yml 无法解析/);
  });
});

describe('内容仓 codehuan.yml、business.yml、website.yml 与 stats', () => {
  test('codehuan.yml 的 name 解析为 代码小桓', () => {
    assert.equal(parseCodehuan(codehuanSource).name, '代码小桓');
  });

  test('business.yml 的第一项 id 解析为 invest-path-sim', () => {
    assert.equal(
      parseBusiness(businessSource).businesses[0]?.id,
      'invest-path-sim',
    );
  });

  test('website.yml 的 song-zh.com startYear 解析为 2025', () => {
    assert.equal(
      parseWebsite(websiteSource)['song-zh.com']?.copyright.startYear,
      2025,
    );
  });

  test('stats/x.json 的 followers 解析为 95', () => {
    assert.equal(
      parseXStats(
        '{"handle":"songzihuan0630","followers":95,"asOf":"2026-12-07"}',
      ).followers,
      95,
    );
  });

  test('stats/github.json 的 version 不是 1 时抛出错误', () => {
    assert.throws(
      () =>
        parseGithubStats(
          '{"version":2,"generatedAt":"2026-12-08T00:18:16.262Z","contributions":{"total":0,"days":[{"date":"2026-12-07","count":0}]},"repos":{}}',
        ),
      /version 必须是 1/,
    );
  });
});
