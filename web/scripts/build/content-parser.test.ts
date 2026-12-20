import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import {
  collectRelativeImages,
  parseChatContext,
  parsePost,
  parseProfile,
  parseProjectsYaml,
  parsePublishedPosts,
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
  test('profile.yml 的 title 解析为 关于小桓', () => {
    assert.equal(parseProfile(profileSource).title, '关于小桓');
  });

  test('profile.yml 的 location 解析为 广州', () => {
    assert.equal(parseProfile(profileSource).location, '广州');
  });

  test('profile.yml 的 identity.id 解析为 A', () => {
    assert.equal(parseProfile(profileSource).identity.id, 'A');
  });

  test('profile.yml 缺少 location 时抛出错误', () => {
    assert.throws(
      () => parseProfile(profileSource.replace('location: "广州"\n', '')),
      /location 必须是非空字符串/,
    );
  });

  test('profile.yml 含未知字段 H 时抛出错误', () => {
    assert.throws(
      () =>
        parseProfile(
          `${profileSource}H:\n  id: "H"\n  title: "约束"\n  items:\n    - "地点只说广州。"\n`,
        ),
      /含未知字段 H/,
    );
  });

  test('profile.yml 的 identity.id 不是 A 时抛出错误', () => {
    assert.throws(
      () => parseProfile(profileSource.replace('id: "A"', 'id: "Z"')),
      /identity 的 id 必须是 A/,
    );
  });

  test('profile.yml 的 identity.items 为空时抛出错误', () => {
    assert.throws(
      () =>
        parseProfile(
          profileSource.replace('items:\n    - "在广州。"', 'items: []'),
        ),
      /identity 的 items 至少 1 条/,
    );
  });

  test('chat-context.md 正文包含 ## H. 给小码的使用提示', () => {
    assert.equal(
      parseChatContext(chatSource).body.includes('## H. 给小码的使用提示'),
      true,
    );
  });

  test('chat-context.md 缺少 ## H. 时抛出错误', () => {
    assert.throws(
      () => parseChatContext(chatSource.replace(/## H\.[\s\S]*$/, '')),
      /缺少 ## H/,
    );
  });

  test('profile.yml 无法解析时抛出错误', () => {
    assert.throws(() => parseProfile('title: [\n'), /profile.yml 无法解析/);
  });
});
