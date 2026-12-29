# AGENTS.md

本文件为 Agent 开发的工作约定，开始工作前请先阅读
[ARCHITECTURE.md](ARCHITECTURE.md) 了解项目的设计结构和约束。

## 目录结构

_下列目录都是约定位置。空目录不会入库（除非放
`.gitkeep`），所以仓库里现在可能看不到，需要时再添加。_

- `.github`、`.vscode` 为共享的开发文件，本地的私有配置应被 .gitignore 忽略。
- `api` 后端服务。
- `web` 前端服务。
- `config` 共享配置包 `@huansite/config`：`config.json` 技术与统计配置（`site`
  字段），`privacy.json` 隐私政策全文（联系邮箱由站点身份填入）。
- `content` 内容加载层包 `@huansite/content`：内容别名的类型声明、Vite
  插件、Node 解析钩子与本地占位数据；`scripts/`
  放构建前同步内容仓的脚本。实际内容在独立内容仓。
- `tests` 项目级测试：工作流、wrangler 配置、构建产物的链接爬取。
- `scripts` 项目脚本（只服务于构建产物检查）。`scripts/audit-build.ts`
  直接执行；`scripts/audit/` 只导出函数。

### 文档结构

- `AGENTS.md`、`ARCHITECTURE.md`
  文档为项目的执行宪法，约束力仅次于用户的直接指令。
  - `AGENTS.md` 为工作过程约束，指导如何正确的编写代码。
  - `ARCHITECTURE.md`
    为工作结果的约束，指导代码应该是什么样子，必须包含每个模块的简要说明（具体说明在模块的
    `index.ts` 或具体文件的顶部）和仓库目录结构。
- `README.md` 为人类阅读的项目快速上手指南，仅供参考。

## UI/UX

颜色、字号和间距写在 `web/app/app.css`。不引入设计令牌包，不把颜色散落进组件。

### 设计原则

- 不要使用中点 “·”作为文案的分隔符。如果有，移除它。
- 不要在界面添加冗余的解释性描述文本。
- 文案用中文，长短适合所在位置。站名、邮箱和 GitHub/X 外链以内容仓的 `profile`
  与 `codehuan` 为准。
- 页头、导航、主内容和页脚各自只有一个地标。每个页面只有一个 `h1`。
- 图标链接必须有可访问名称。名称放在该组件的 `text.ts`。

## 前端

- 前端使用 Vite 打包，React Router 8。
- 构建时预渲染 `web/app/lib/pages.ts` 列出的路径和 `/404`。没有 SSR 运行时。
- 目录结构严格划分（均在 `web/` 下）：
  - `app` 源码文件
    - `components` 无状态的纯 UI 组件，不涉及业务逻辑。
    - `lib` 无状态的纯逻辑代码。
    - `routes` 页面路由和页面 meta。
    - `app.css` 入口样式表。
    - `entry.server.tsx` 预渲染期间的服务入口。
    - `root.tsx` 入口组件。`html` 的 `lang` 保持 `zh-CN`。
    - `routes.ts` 路由配置。
  - `public` 不经过 Vite 压缩的资源。`robots.txt` 由构建生成，不放这里。
    `_redirects` 是 Static Assets 重定向文件：把 `/index.html` 与带尾斜杠的路径
    301 到规范地址，把 `/en/office` 与 `/en/office/*` 以 302 转到
    `/office`，并把旧版官网遗留路径（`/opensource`、`/opensource/faq`、
    `/opensource/security-policy`、`/opensource/mit-license`、`/contact`、
    `/info/contact`、`/profile`、`/blog`、`/blog/post/*`、`/blog/category/*`、
    `/moments`、`/moments/post/*` 及其带尾斜杠路径）以 301
    转到对应现有页面（`.md` 路径保持 404）。不为它写 Worker 代码。
  - `scripts` 只服务于构建、打包和被测试。

模块测试与被测代码放在同一目录。跨页面的路由约束可以放在
`web/app/routes.test.ts`。

### 代码原则

以下路径相对于 `web/`。

- `app/components/`：纯界面。文案由调用方通过 props
  传入。框架自身的文案（跳到正文、图标名称）在该目录的 `text.ts`。
- `app/lib/`：页面清单、长文、meta、请求封装。换一个文案也能复用的计算放在这里。
- `app/routes/`：页面组装与 meta，不写新的通用组件。

**引用方向：**

| 目录          | 可以引用              | 不能引用                 |
| ------------- | --------------------- | ------------------------ |
| `routes/`     | `components/`、`lib/` | `api/` 的运行时代码      |
| `components/` | `components/`、`lib/` | `routes/`                |
| `lib/`        | `lib/`                | `components/`、`routes/` |

- 引用路径：同目录内用 `./`，跨目录用 `#/` 别名（`web/package.json` 的
  `imports`，`#/*` 指向 `web/app/`）。

### 核心约束

- 纯静态站。前端构建产物不提供 `/api` 路径。
- 不 import 后端代码。`fetch` 只写在 `web/app/lib/api.ts` 的 `apiFetch`。
- 界面文案写在所属目录的
  `text.ts`（`as const`）。站点外链来自内容仓；规范地址默认值在
  `config/config.json` 的 `site.url`（经由 `@huansite/config`
  读取）。隐私政策全文在 `config/privacy.json`，联系邮箱从
  站点身份填入。
- 站点基准地址与是否禁止收录只从 `lib/site-url.ts` 的 `siteUrl`、`siteNoindex`
  取得（构建期 `SITE_URL`、`SITE_NOINDEX` 覆盖 `config.json`
  默认值），不在代码里
  写死域名，也不直接用 `config.site.url` 拼地址。只有 `lib/analytics.ts` 的统计
  生产域名判断写死 `song-zh.com`，不跟随 `SITE_URL`。
- 新页面要同时改三处：`routes.ts`、`lib/pages.ts`（预渲染、title、description、sitemap）、对应的
  route 文件。404 不进 sitemap。
- OG 分享图只有 `web/public/og/` 下三张手工制作的 1200×630 PNG：
  `default.png`（中文书桌图）、`default-en.png`（英文书桌图）和
  `office.png`（办公室室内图）。不写生成脚本，不按页面另做图，替换时原样放入文件。
  `/en` 常规官网页与英文文章页用 `default-en.png`，`/office/floor`、
  `/office/projects`、`/office/chat` 用 `office.png`，其余页面（含 `/office`、
  中文文章页和 404）用 `default.png`；映射在 `lib/site-meta.ts`、
  `lib/site-meta-en.ts` 与 `lib/pages.ts`。
- `components` 必须用二级目录区分，严禁平铺。
- 严禁直接在 `web/app` 顶层新增逻辑文件。
- 组件的基础文案在目录的 `text.ts`，严禁混入代码。
- 前端的技术与统计配置在
  `config/config.json`，严禁混入代码。个人与品牌字段从内容仓读取。隐私政策全文在
  `config/privacy.json`。
- 全站与办公室埋点（PostHog）：全站公共属性（`locale`、`page_group`）、`$pageview`
  路由上报与三个全站自定义事件在 `lib/site-analytics.ts`（接线在
  `routes/site-analytics.ts`）；办公室事件名用 `office_` 前缀加
  snake_case，类型写在 `lib/office-analytics.ts` 的
  `OfficeEventMap`；不记输入内容、AI 问答原文、站外链接 query/hash
  或邮箱地址，不逐帧上报；只在生产域名发；不开 autocapture、session
  replay、热图与死点击，`person_profiles` 为 `identified_only`；SDK 只能动态
  `import()`。

## 后端

- 使用 Vite 打包成单文件，供 Cloudflare Worker 加载。
- 目录结构（均在 `api/` 下）：
  - `src/health/` 健康检查。
  - `src/chat/` AI 对话（`POST /api/chat`：校验、每 IP 限流、D1
    每日全站上限、经提供商接口流式转发，第一个提供商是 DeepSeek）。
  - `src/posthog/` PostHog 同域转发（`/hz/*`，白名单路径，转到 US Cloud）。
  - `src/app.ts` 组装 Hono 应用。
  - `src/worker.ts` Cloudflare Workers 入口。
  - `src/node.ts` 本地 Node 入口。不进入 Worker 的 import 链。
- `tests` 留给后端集成测试。单元测试与被测模块同目录，命名 `*.test.ts`。

### 核心约束

- 只注册 `/api` 以下的路由和 `/hz/*`。`GET /api/health` 返回 `{"status":"ok"}`。
- `/hz/*` 只转发白名单路径到 PostHog US Cloud，不带访客
  Cookie，不记录请求内容，不缓存。
- 只绑定一个 D1：`DB_CHAT`，存 `/api/chat` 的每日计数。自定义域名由
  `wrangler.jsonc` 的 `routes` 托管：`song-zh.com` 与
  `www.song-zh.com`。不添加其他 D1、KV、支付或 Turnstile。
- D1 迁移放 `deploy/migrations/production` 和 `deploy/migrations/test`，不放
  `api/` 下。两份内容一致。
- 对话提供商只实现 `api/src/chat/provider.ts` 的 `ChatProvider`，并登记在
  `providers.ts`。不引入 AI SDK，不经 AI Gateway。
- 对话的历史条数、单条字数和每日上限只在 `api/src/chat/limits.ts` 定义；前端
  `web/app/lib/chat-format.ts` 的 `HISTORY_MESSAGES`、`MAX_INPUT_CHARS`
  与它保持一致。
- D1 出错时 `/api/chat` 拒绝请求（503），不放行：每日上限是花费的硬顶。
- 密钥不进仓库、issue、PR 和日志。
- Worker 的 import 链不能包含 `node:` 模块。

### 后端模块的形态

- `index.ts` 为出口，头部注释写依赖输入、目标输出、任务边界。
- 具体实现放在同目录的另一个文件，测试与它对齐。

```text
api/src/health/
├─ index.ts
├─ health.ts
└─ health.test.ts
```

## 模块化开发原则

- 优先按页面和接口切分，而不是按技术层把同一次改动拆散。
- 业务配置和代码逻辑分离。
- 单元测试就近放在模块目录。
- 前后端联合或仓库级约束放在顶层 `tests/`。

## 代码边界

- `scripts`、`web/scripts`、`content/scripts`
  只能放构建和检查脚本，禁止被产品源码依赖。
- `scripts/audit-build.ts` 由 `node` 直接执行。`scripts/audit/` 与
  `web/scripts/build/` 只导出函数，`content/scripts/`
  里的解析与同步模块也只导出函数。
- 共享配置与内容加载层分别放在 `config/`（`@huansite/config`）和
  `content/`（`@huansite/content`），`web`、`api` 与根目录脚本通过包名引用，
  不用 `../` 跨包读取。内容同步统一执行
  `pnpm --filter @huansite/content run sync-content`。
- 能归属到 `api` 或 `web` 的代码不要放在顶层。
- `api` 与 `web` 不得互相引用运行时代码。

## 代码可读性原则

- 代码的可读性高于一切。
- 前后端各模块的「依赖输入」「目标输出」「任务边界」统一写在该模块 `index.ts`
  的头部注释中。
- 模块的单元测试就近放在模块目录内，命名为 `*.test.ts`。

**编写新代码时：**

- 使用 biome 和 tsc 检查问题。
- 优先解决问题，而不是用 `biome-ignore`
  压制。只有在压制反而更易读时才允许，并且必须在 PR 里说明。
- 宁可新建目录，也不要破坏现有分组。
- 一个模块只做它头部注释里写的那件事。

## 测试原则

`biome` 和 `typescript` 的类型检查属于代码质量检查，不属于测试。测试用
`node --test`。对构建产物的 axe-core、Lighthouse SEO 和链接爬取是
`pnpm run audit`，在构建之后运行。

### 写测试

- 一条用例只断言一条可观察结果。标题写出状态码、字段和比较对象。
- 断言 HTTP
  状态、返回字段、页面路径、规范地址、工作流是否部署。不锁调用顺序，也不对无关的整份对象做快照。
- 文案和 `text.ts`、`config.json`、`privacy.json` 或内容仓同一来源比较。
- 工作流和 `wrangler.jsonc`
  只断言语义：触发分支、权限、密钥来源、是否部署、`run_worker_first`、有没有 D1
  和自定义域名。不锁缩进和整文件逐行相等。
- 不为覆盖率补测试。

### 用测试

- 提交前跑 `pnpm test`。`web` 里的用例在 `web` 包内跑。
- 失败时先分清是契约破了，还是测试锁了无关细节。不为变绿去放宽状态码、密钥来源或部署条件。

### 改测试

- 用户没要求时，只为新行为加测试。
- 状态码、`/api/health` 的
  `status`、规范地址、`run_worker_first`、密钥来源和「什么时候部署」这些契约保持会失败。

## 代码托管

代码由 `git` 管理，并托管于 GitHub。

- 禁止推送到 `main` 分支。
- 代码推送必须使用 PR 请求合并。合并使用 rebase merge。
- 禁止 force push，禁止跳过 hooks。
- 本地 Checkpoint 备份提交采用 `backlog: checkpoint #n`。推送前用 rebase
  压掉这些提交。

### Pull Requests Review

审查以 [AGENTS.md](AGENTS.md) 和 [ARCHITECTURE.md](ARCHITECTURE.md) 为准。

## 项目部署

项目部署于 Cloudflare。

- `test.yml` 检查目标为 `main` 的 PR，不部署；合入 `main` 的代码由
  `main-preview.yml` 复用它检查。
- `preview.yml` 只为同仓库、非草稿、目标分支为 `main` 的 PR 发布预览（只走
  `pull_request`）。关闭或转回草稿时删除；关闭另由 `pull_request_target`
  触发下线，该作业不检出、不运行 PR 代码。
- `main-preview.yml` 在合入 `main` 或在 `main` 上 `workflow_dispatch` 时先复用
  `test.yml`，通过后执行
  `wrangler versions upload --env="" --preview-alias main`
  上传新版本到固定预览地址（不部署生产）。非 `main` 的 dispatch 不跑作业。
  上传作业检出本次触发的提交与内容仓 `main`。
- 推送 `v*` tag 且该提交已经在 `main` 历史上，才由 `release.yml`
  部署生产。部署前
  先执行 `wrangler d1 migrations apply DB_CHAT --remote --env=""`，迁移失败就不
  部署。打 tag 前须维护者同意。PR 预览、生产发布与每日刷新拉取内容仓最新的 `v*`
  tag；`test.yml` 与 `main-preview.yml` 拉内容仓 `main`。
- 需要回滚生产时由维护者手动执行 `wrangler rollback`，仓库不再提供回滚工作流。
- 预览构建（`preview.yml` 的 `wrangler preview`、`main-preview.yml` 的
  `versions upload`）设 `SITE_URL` 为各自的预览地址、`SITE_NOINDEX` 为 `1`。
  生产构建（`test.yml`、`release.yml`）不设这两个变量。
- `CLOUDFLARE_API_TOKEN` 只来自
  `secrets.CLOUDFLARE_API_TOKEN`。不要在工作流里写入令牌，也不要改用别的 secret
  名字。
- `pnpm exec wrangler deploy --dry-run --env=""` 只检查顶层配置。不要去掉
  `--dry-run`。

## 提交前验收

```shell
pnpm run check
pnpm test
pnpm run build
pnpm run audit
pnpm exec wrangler deploy --dry-run --env=""
```

`pnpm run audit` 需要本机构建产物和 Puppeteer 附带的 Chrome。CI 在
`pnpm run build` 之后执行它。改动站点地址或收录相关代码时，再用预览模式验一遍
（构建和审计用同样的环境变量）：

```shell
SITE_URL=https://pr-999-huansite-web-v2.songzihuan.workers.dev SITE_NOINDEX=1 pnpm run build
SITE_URL=https://pr-999-huansite-web-v2.songzihuan.workers.dev SITE_NOINDEX=1 pnpm run audit
```
