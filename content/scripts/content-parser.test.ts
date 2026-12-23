import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import {
  collectRelativeImages,
  parseBusiness,
  parseChatContext,
  parseChatPersona,
  parseCodehuan,
  parsePost,
  parseProfile,
  parseProjectsYaml,
  parsePublishedPosts,
  parseWebsite,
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

const projectsYaml = `owner: "example-author"
projects:
  - repo: "sample-notes"
    name: "示例笔记仓库"
    summary: "存放示例笔记的公开仓库。"
    category: "示例工具"
    language: "TypeScript"
`;

const profileSource = `person:
  legalName: "示例作者"
  nickname: "小样"
  role: "示例开发者"
  location: "示例城"
bio:
  intro: "在示例城。"
  focus: "喜欢示例程序。"
timeline:
  - period: "2020–2022"
    summary: "开始编写示例项目。"
values:
  - title: "先写清楚"
    detail: "先把步骤写明白。"
accounts:
  email:
    value: author@example.com
    link: mailto:author@example.com
  github:
    value: example-author
    link: https://github.com/example-author
  x:
    value: "@example_author"
    link: "https://x.com/example_author"
`;

const chatSource = `---
title: "示例对话补充资料"
description: "对话上下文"
---

# 示例对话补充资料

## 给前台的使用提示
- 只根据示例资料回答。
`;

const personaSource = `name: "小样助手"
role: "前台接待员"
intro: "小样助手是「{name}」的前台接待员。"
rules:
  - "你是「{name}」的前台接待员「小样助手」。"
  - "提到{person}时一律用第三人称称「{person}」。"
`;

const codehuanSource = `name: "示例空间"
type: "数字空间"
owner: "示例作者（小样）"
location: "示例城"
intro: "数字空间。"
receptionist:
  name: "小样助手"
  role: "前台接待员"
  intro: "接待访客。"
licensing:
  articles: "CC BY 4.0"
  code: "以各仓库 LICENSE 为准"
contacts:
  items:
    - name: "邮箱"
      value: "author@example.com"
      link: "mailto:author@example.com"
  tips: "请发邮件。"
  impersonationNote: "未列出的账号非本人。"
announcements: []
quickLinks: []
headerLinks: []
footerLinks: []
`;

const businessSource = `businesses:
  - id: "sample-notes"
    name: "示例笔记"
    tagline: "写成可复现笔记"
    url: "https://notes.example.com"
    status: "已上线"
    tags:
      - "文档工具"
`;

const englishBusinessSource = `businesses:
  - id: "sample-notes"
    name: "Sample Notes"
    tagline: "Write sample steps as notes"
    url: "https://notes.example.com"
    status: "Live"
    tags:
      - "Documentation"
`;

const websiteSource = `example.com:
  copyright:
    name: "示例作者"
    startYear: 2024
  filing:
    icp:
      number: "示例ICP备00000000号"
      url: "https://beian.example.com/"
    publicSecurity:
      number: "示例公网安备00000000000000号"
      url: "https://beian.example.com/police"
`;

const englishWebsiteSource = `example.com:
  copyright:
    name: "Sample Author"
    startYear: 2024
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

  test('未写 category 时不输出 category', () => {
    assert.equal('category' in parsePost(postSource), false);
  });

  test('frontmatter 的 category 解析为分类名', () => {
    assert.equal(
      parsePost(
        postSource.replace(
          'draft: false',
          'draft: false\ncategory: "编程与开发"',
        ),
      ).category,
      '编程与开发',
    );
  });

  test('category 为空字符串时解析失败', () => {
    assert.throws(() =>
      parsePost(
        postSource.replace('draft: false', 'draft: false\ncategory: ""'),
      ),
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

  test('未写 tips 时不输出 tips', () => {
    assert.equal('tips' in parsePost(postSource), false);
  });

  test('tips 解析为去掉空白后的提示数组', () => {
    assert.deepEqual(
      parsePost(
        postSource.replace(
          'draft: false',
          'draft: false\ntips:\n  - "文章已过时"\n  - "  "\n  - "请看新版本"',
        ),
      ).tips,
      ['文章已过时', '请看新版本'],
    );
  });

  test('tips 不是字符串数组时解析失败', () => {
    assert.throws(
      () =>
        parsePost(
          postSource.replace('draft: false', 'draft: false\ntips: "过时"'),
        ),
      /tips 必须是字符串数组/,
    );
  });

  test('未写 aiTranslated 时不输出 aiTranslated', () => {
    assert.equal('aiTranslated' in parsePost(postSource), false);
  });

  test('aiTranslated: true 时解析为 true', () => {
    assert.equal(
      parsePost(
        postSource.replace('draft: false', 'draft: false\naiTranslated: true'),
      ).aiTranslated,
      true,
    );
  });

  test('aiTranslated 不是布尔值时解析失败', () => {
    assert.throws(
      () =>
        parsePost(
          postSource.replace(
            'draft: false',
            'draft: false\naiTranslated: "yes"',
          ),
        ),
      /aiTranslated 必须是布尔值/,
    );
  });
});

describe('内容仓 projects.yml', () => {
  test('owner 解析为 example-author', () => {
    assert.equal(parseProjectsYaml(projectsYaml).owner, 'example-author');
  });

  test('第一项 repo 解析为 sample-notes', () => {
    assert.equal(
      parseProjectsYaml(projectsYaml).projects[0]?.repo,
      'sample-notes',
    );
  });

  test('未写 featured 时 featured 是 false', () => {
    assert.equal(parseProjectsYaml(projectsYaml).projects[0]?.featured, false);
  });

  test('缺少 repo 时抛出错误', () => {
    assert.throws(
      () =>
        parseProjectsYaml(`owner: "example-author"
projects:
  - name: "示例笔记仓库"
    summary: "一句话"
    category: "示例工具"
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
      () =>
        parseProjectsYaml(projectsYaml.replace('sample-notes', 'sample/notes')),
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

describe('内容仓 profile.yml、chat/context.md 与 chat/persona.yml', () => {
  test('profile.yml 的 person.location 解析为 示例城', () => {
    assert.equal(parseProfile(profileSource).person.location, '示例城');
  });

  test('profile.yml 的 accounts.github.value 解析为 example-author', () => {
    assert.equal(
      parseProfile(profileSource).accounts.github.value,
      'example-author',
    );
  });

  test('profile.yml 缺少 location 时抛出错误', () => {
    assert.throws(
      () => parseProfile(profileSource.replace('  location: "示例城"\n', '')),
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
            'timeline:\n  - period: "2020–2022"\n    summary: "开始编写示例项目。"\n',
            'timeline: []\n',
          ),
        ),
      /timeline 至少 1 条/,
    );
  });

  test('chat/context.md 正文包含示例对话补充资料', () => {
    assert.equal(
      parseChatContext(chatSource).body.includes('示例对话补充资料'),
      true,
    );
  });

  test('chat/context.md 正文为空时抛出错误', () => {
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

  test('chat/persona.yml 的 name 解析为 小样助手', () => {
    assert.equal(parseChatPersona(personaSource).name, '小样助手');
  });

  test('chat/persona.yml 的 rules 含 {person} 占位', () => {
    assert.equal(
      parseChatPersona(personaSource).rules.some((rule) =>
        rule.includes('{person}'),
      ),
      true,
    );
  });

  test('chat/persona.yml 缺少 rules 时抛出错误', () => {
    assert.throws(
      () =>
        parseChatPersona(`name: "小样助手"
role: "前台接待员"
intro: "接待访客。"
`),
      /rules 至少 1 条/,
    );
  });

  test('profile.yml 无法解析时抛出错误', () => {
    assert.throws(() => parseProfile('person: [\n'), /profile.yml 无法解析/);
  });
});

describe('内容仓 codehuan.yml、business.yml 与 website.yml', () => {
  test('codehuan.yml 的 name 解析为 示例空间', () => {
    assert.equal(parseCodehuan(codehuanSource).name, '示例空间');
  });

  test('公告可选 url 支持站内路径与 http(s) 外链', () => {
    for (const url of [
      '/office',
      'https://tools.example.com',
      'http://example.com/a',
    ]) {
      const parsed = parseCodehuan(
        codehuanSource.replace(
          'announcements: []',
          `announcements:\n  - text: "示例公告"\n    url: "${url}"`,
        ),
      );
      assert.equal(parsed.announcements[0]?.url, url);
    }
  });

  test('公告未写 url 时不输出 url', () => {
    const parsed = parseCodehuan(
      codehuanSource.replace(
        'announcements: []',
        'announcements:\n  - text: "示例公告"',
      ),
    );
    assert.equal('url' in (parsed.announcements[0] ?? {}), false);
  });

  test('公告 url 拒绝 javascript: 与协议相对地址', () => {
    for (const url of [
      'javascript:alert(1)',
      '//evil.example.com',
      'data:text/html,x',
      'office',
    ]) {
      assert.throws(
        () =>
          parseCodehuan(
            codehuanSource.replace(
              'announcements: []',
              `announcements:\n  - text: "示例公告"\n    url: "${url}"`,
            ),
          ),
        /url 格式无效/,
        url,
      );
    }
  });

  test('business.yml 的第一项 id 解析为 sample-notes', () => {
    assert.equal(
      parseBusiness(businessSource).businesses[0]?.id,
      'sample-notes',
    );
  });

  test('business.yml 未写 featured 时 featured 是 false', () => {
    assert.equal(parseBusiness(businessSource).businesses[0]?.featured, false);
  });

  test('business.yml 的 featured: true 解析为 true', () => {
    assert.equal(
      parseBusiness(
        businessSource.replace(
          '      - "文档工具"',
          '      - "文档工具"\n    featured: true',
        ),
      ).businesses[0]?.featured,
      true,
    );
  });

  test('business.yml 的 featured: false 解析为 false', () => {
    assert.equal(
      parseBusiness(
        businessSource.replace(
          '      - "文档工具"',
          '      - "文档工具"\n    featured: false',
        ),
      ).businesses[0]?.featured,
      false,
    );
  });

  test('business.yml 的 featured 不是布尔值时抛出错误', () => {
    assert.throws(
      () =>
        parseBusiness(
          businessSource.replace(
            '      - "文档工具"',
            '      - "文档工具"\n    featured: "yes"',
          ),
        ),
      /featured 必须是布尔值/,
    );
  });

  test('business.yml 的 note 解析为补充说明', () => {
    assert.equal(
      parseBusiness(
        businessSource.replace(
          '      - "文档工具"',
          '      - "文档工具"\n    note: "示例补充"',
        ),
      ).businesses[0]?.note,
      '示例补充',
    );
  });

  test('business.yml 的 pricing 解析为收费说明', () => {
    assert.equal(
      parseBusiness(
        businessSource.replace(
          '      - "文档工具"',
          '      - "文档工具"\n    pricing: "免费"',
        ),
      ).businesses[0]?.pricing,
      '免费',
    );
  });

  test('business.yml 的 status 非法值时抛出 business.yml 第 1 项 的 status 无效', () => {
    assert.throws(
      () => parseBusiness(businessSource.replace('已上线', 'Live')),
      /business\.yml 第 1 项 的 status 无效/,
    );
  });

  test('en/business.yml 的 status Live 解析为 Live', () => {
    assert.equal(
      parseBusiness(englishBusinessSource, 'en/business.yml').businesses[0]
        ?.status,
      'Live',
    );
  });

  test('en/business.yml 的 status In development 解析为 In development', () => {
    assert.equal(
      parseBusiness(
        englishBusinessSource.replace('Live', 'In development'),
        'en/business.yml',
      ).businesses[0]?.status,
      'In development',
    );
  });

  test('en/business.yml 的 status Discontinued 解析为 Discontinued', () => {
    assert.equal(
      parseBusiness(
        englishBusinessSource.replace('Live', 'Discontinued'),
        'en/business.yml',
      ).businesses[0]?.status,
      'Discontinued',
    );
  });

  test('en/business.yml 的 status 非法值时抛出 en/business.yml 第 1 项 的 status 无效', () => {
    assert.throws(
      () =>
        parseBusiness(
          englishBusinessSource.replace('Live', '已上线'),
          'en/business.yml',
        ),
      /en\/business\.yml 第 1 项 的 status 无效/,
    );
  });

  test('website.yml 的 example.com startYear 解析为 2024', () => {
    assert.equal(
      parseWebsite(websiteSource)['example.com']?.copyright.startYear,
      2024,
    );
  });

  test('website.yml 缺少 filing 时抛出 website.yml 的 example.com 缺少 filing', () => {
    assert.throws(
      () => parseWebsite(englishWebsiteSource),
      /website\.yml 的 example\.com 缺少 filing/,
    );
  });

  test('en/website.yml 未写 filing 时 example.com startYear 解析为 2024', () => {
    assert.equal(
      parseWebsite(englishWebsiteSource, 'en/website.yml')['example.com']
        ?.copyright.startYear,
      2024,
    );
  });

  test('en/website.yml 未写 filing 时不输出 filing', () => {
    assert.equal(
      'filing' in
        (parseWebsite(englishWebsiteSource, 'en/website.yml')['example.com'] ??
          {}),
      false,
    );
  });
});
