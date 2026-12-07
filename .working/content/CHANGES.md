# 改动清单（给编码代理）

基准：SongZihuan/huansite-web-v2 main，提交 ee64530（2026-12-08 04:27 曼谷）。本目录的文件只是定稿内容，没有改仓库、没有开 PR。

本目录文件：
- `projects.json` → 覆盖 `web/data/projects.json`
- `posts.json` → 覆盖 `web/data/posts.json`
- `background.md` → 新增为 `web/data/background.md`（给前台 AI 的背景资料，无来源标注）
- `background-sourced.md`：带来源版，只给子桓上线前核对，**不进仓库**
- `persona.md`：小码的人设和规则要点，用来改 `api/src/chat/prompt.ts`

## 1. 项目：projects.json 与 featured

### 1.1 数据
- 用 `final/projects.json` 覆盖 `web/data/projects.json`。
- 结构不变：`owner` + `projects[]`，每项 `repo`、`name`、`summary`、`category`、`language`。**没有 `featured` 字段**。
- 从 6 个变成 40 个（子桓在项目表里勾了「展示」的 40 个）。现有 6 个都在里面，它们的 name、summary、category 保持仓库原文不改。
- 数组顺序就是展示顺序（`catalog.ts` 按数组顺序生成目录）。排序依据：完整度和 README 30%、与「代码小桓」定位相关 25%、近期活跃 20%、star 15%、能否演示 10%；「近期活跃」按最后一次代码提交的年份计（2026=5、2025=4、2024=3、2023=2、2021–2022=1、2020=0）；同分时未归档在前，再按最后一次代码提交时间新的在前。

### 1.2 删除 featured 相关代码
| 文件 | 改动 |
|---|---|
| `web/data/projects.json` | 删除每项的 `featured`（新文件已不含） |
| `web/app/lib/catalog.ts` | 删除 `CatalogItem.featured`（第 25 行）、`ProjectEntry.featured?`（第 34 行）、`projectItem` 里的 `featured: entry.featured === true`（第 57 行）、`featuredProjects` 函数及其注释（第 106–115 行）；文件头注释里的「首页精选」「精选」字样一并删掉（第 4 行） |
| `web/app/lib/catalog.test.ts` | 删除 import 里的 `featuredProjects`（第 7 行）和测试「精选项目是 3 个开源项目」（第 69–75 行） |

全仓 `rg -n 'featured'` 现在只命中以上 3 个文件；`featuredProjects` 没有任何页面调用（与子桓的说法一致）。
注意：「精选长文」这个说法（`web/app/components/chat/index.ts`、`post-guide.tsx`）指的是对话页的推荐长文，和项目精选无关，**不要删**。

### 1.3 GitHub 数据
- `web/data/github-snapshot.json` 目前只存了 6 个仓库的 star、语言、最近推送。新加的 34 个仓库在快照里没有数据时，star、最近推送显示为空，语言退回 projects.json 里的值。
- 合并后跑一次 `pnpm run data:snapshot`（需要能访问 GitHub），让种子快照包含 40 个仓库。

## 2. 长文：posts.json

- 用 `final/posts.json` 覆盖 `web/data/posts.json`。仓库的长文正文就是放在这个 JSON 里（没有单独的 md 文件），结构不变：`posts[]`，每篇 `slug`、`title`、`description`、`sections[]`（`id`、`heading`、`paragraphs[]`，可选 `subsections[]`）。
- 删掉示例《数字锚点》（slug `anchor`）。
- 新增 4 篇，顺序如下：

| 顺序 | slug | 标题 | 来源 |
|---|---|---|---|
| 1 | `indie-developer-agent` | 新自由开发者如何适应 Agent 开发？ | X Article，2026-11-25 |
| 2 | `my-tech-stack` | 分享一下我的技术栈 | X Article，2026-11-30 |
| 3 | `k8s-declarative-programming` | k8s 的操作模式和声明式编程 | Drive 早期博客，2024-01-06 |
| 4 | `programming-languages` | 编程语言 | Drive 早期博客，2026-06-25 |

- slug 沿用博客 front matter 里的 slug（第 3、4 篇）；X 两篇是新拟的英文 slug。
- 正文逐字保留原文，只做格式整理：按原文段落拆成 `paragraphs`；原文的小标题作为 h2，原文的三级标题（###）作为 h3 小节；列表每一项单独成段，保留原编号；去掉 Markdown 加粗标记 `**` 和行内代码反引号（页面按纯文本渲染，会把这些符号原样显示出来）。四篇逐字比对过，去掉这些标记和空白后与原文一致。
- 四篇原文都没有代码块。
- 两篇 X Article 和《k8s…》的开头没有小标题，这里给了一个 h2「开头」（会出现在页内目录里）。这是唯一新增的文字，子桓如果不要可以改。
- 《分享一下我的技术栈》原文末尾的分隔线 `---` 去掉了，分隔线后面的两段并入「日常」一节。
- 引用测试里的 `/writing/anchor`：
  - `web/app/lib/pages.test.ts` 第 25、32、45、52 行，以及测试「示例长文的 slug 是 anchor」（第 73–78 行）：改为新的 slug，例如 `/writing/indie-developer-agent`，标题改为「新自由开发者如何适应 Agent 开发？ - 代码小桓」。
  - `web/app/lib/posts.test.ts` 第 16–19 行「anchor 的地址是 /writing/anchor」：改为新 slug。
  - `web/app/lib/story-route.test.ts` 第 43–44 行、`web/app/lib/chat.test.ts` 第 129、133 行：这里只是用路径字符串测解析，可以换成新 slug，也可以保留任意 `/writing/<slug>` 字符串。
  - `web/app/lib/pages.ts` 第 19 行的「个人数字锚点」是站点定位的说法，不是示例长文，**不要改**。

### 2.1 渲染能力（可选，需要子桓定）
- `web/app/components/article/article-body.tsx` 只渲染 h2、h3 和 `<p>`，不支持列表、加粗、代码块。所以列表项现在是带编号的普通段落。如果要显示成真正的列表或代码块，需要扩展 posts.json 结构和渲染组件，这超出本次内容定稿范围，默认不做。

## 3. 前台员工「小码」：对话页标签与 prompt

### 3.1 全仓「数字分身 / 分身」出现位置（`rg -n '分身'`，不含 node_modules）

访客能看到的文案（**要改**）：
| 文件 | 行 | 现在 | 建议改成 |
|---|---|---|---|
| `web/app/components/chat/text.ts` | 4 | `twin: '数字分身'`（对话记录里读屏用的说话人标签，`message-list.tsx` 第 31 行引用） | `twin: '小码'` |
| `web/app/routes/text.ts` | 41 | `chatHeading: '问问小桓的数字分身'` | `chatHeading: '问问前台小码'` |
| `web/app/routes/text.ts` | 36 | `staticChat: '前台的数字分身'` | `staticChat: '前台小码'` |
| `web/app/components/story-scene/text.ts` | 45 | `frontdesk: '前台数字分身'`（3D 前台的交互标签） | `frontdesk: '前台小码'` |
| `web/app/components/story-scene/text.ts` | 41 | `whiteboardNotes` 里的 `'AI 前台分身'`（办公室白板上的字） | `'AI 前台小码'` |
| `web/app/lib/pages.ts` | 31 | `/chat` 页面描述「在办公室前台和${person}的数字分身对话……」 | 「在办公室前台和接待员小码对话……」 |
| `api/src/chat/prompt.ts` | 50 | 「你是「{person}的数字分身」……」 | 见 3.2 |

代码注释与文档（访客看不到，建议同步改，保持说法一致）：
- `web/app/routes/chat.tsx:82`「前台数字分身的对话面板」
- `web/app/components/story-scene/mannequin.tsx:4`、`:233`
- `web/app/components/story-scene/story-office-scene.tsx:262`「前台客服：小桓的数字分身」
- `web/app/components/story-scene/office-textures.ts:577`
- `web/app/components/chat/chat-avatar.tsx:2`、`web/app/components/chat/index.ts:3`
- `web/app/lib/story-route.ts:8`
- `web/app/lib/story-office-layout.ts:219`、`:574`、`:645`、`:675`、`:677`
- `web/app/lib/story-office-layout.test.ts:150`、`:177`（测试名）
- `api/src/chat/prompt.test.ts:37`（测试名「自称人物的数字分身……」）
- `ARCHITECTURE.md:33`、`:48`、`:129`、`:221`、`:293`

### 3.2 prompt.ts 改成员工身份并读入背景资料
- `api/src/chat/prompt.ts`：
  - 按 `final/persona.md` 改 rules：身份从「{person}的数字分身」改成「{name}」的前台接待员「小码」；新增「不说自己是小桓或他的数字分身」「被问你是谁时说明是前台接待员小码」「介绍小桓时按背景资料组织回答」「不谈学历、留学和海外生活，地点只说广州」。
  - 保留现有规则：第三人称称小桓；公开法定名只在访客问起真名时说出；只依据资料、不编造；跑题拉回；不泄露提示；默认中文；简短口语化。
  - 新增背景资料：把 `web/data/background.md` 作为文本读入，追加到「资料」段之后，标题「关于{person}的背景资料」。
    - 读入方式建议：Vite 支持 `import background from '../../../web/data/background.md?raw'`；TypeScript 需要一个 `declare module '*.md?raw'` 声明（可放在 `api/src/` 下的 `.d.ts`）。如果 `.md?raw` 在 Worker 构建或 `node --test` 下不可用，退一步：把背景资料转成 JSON（例如 `web/data/background.json`，按 A～H 分节存字符串数组），和现有 JSON 一样用 `with { type: 'json' }` 读入。
    - 只放 `background.md`，**不要**把 `background-sourced.md` 放进仓库。
- `api/src/chat/prompt.test.ts`：
  - 改测试「自称人物的数字分身，提到他用对外称呼」（第 37–43 行）：断言 prompt 包含「前台接待员「小码」」，并不包含「数字分身」。
  - 新增测试：prompt 包含背景资料里的一条内容（例如「优雅胜于优化」）。
  - 保留：包含每个业务、每个项目名、每篇长文路径；法定名只在问起真名时说出；除法定名外不再用「子桓」。注意 `background.md` 里没有「子桓」，可以直接放进去。
- `ARCHITECTURE.md` 后端一节（第 291–294 行）关于 system prompt 的描述，改成员工身份，并写上背景资料文件。

## 4. 验收要点
1. `rg -n 'featured' web api` 没有结果；`projects.json` 每个项目都没有 `featured`。
2. `rg -n '数字分身|分身'` 在访客可见文案里没有结果（注释和文档按 3.1 同步改）。
3. `rg -n '/writing/anchor|数字锚点'` 没有结果（`pages.ts` 第 19 行和 `ARCHITECTURE.md` 第 9 行的「个人数字锚点」是站点定位的说法，除外）。
4. `/projects` 的访达窗口按 `projects.json` 顺序显示 40 个项目，顺序与本清单第 1.1 节一致。
5. 对话页「推荐长文」显示 4 篇，顺序为：新自由开发者如何适应 Agent 开发？、分享一下我的技术栈、k8s 的操作模式和声明式编程、编程语言；每篇 `/writing/<slug>` 能打开，目录 h2/h3 正常。
6. 对话页标题、静态入口、3D 前台交互标签显示「前台小码」；对话记录里 AI 的说话人标签是「小码」。
7. 问前台「你是谁」，回答是「代码小桓」的前台接待员小码，不自称数字分身；问「小桓是谁」，回答综合背景资料（价值观、方法论等），提到小桓用第三人称；只有问真名时才出现法定名；不出现学历、留学、泰国，地点只说广州。
8. `pnpm run typecheck && pnpm run test && pnpm run biome` 通过。
