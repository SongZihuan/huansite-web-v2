# 系统架构

本文为 `huansite-web-v2`
的整体架构，涵盖页面、Worker、目录、构建产物和检查。过程约定见
[AGENTS.md](AGENTS.md)。

## 整体概览

站点是子桓的个人数字锚点。前后端同仓，部署为一个 Cloudflare Worker：

```text
浏览器 → huansite-web-v2 Worker
          ├─ 静态资源 → Workers Static Assets（web/build/client/）
          └─ /api/* → Hono
```

- **前端（`web/`）**：React Router 8 在构建期预渲染的纯静态站。`ssr` 为
  false。页面不 import 后端运行时代码。
- **后端（`api/`）**：Hono。Worker 入口是 `api/src/worker.ts`，本地入口是
  `api/src/node.ts`。两者都调用 `createApp()`。
- 规范地址是 `https://song-zh.com`，写在 `web/config.json` 的 `site.url`。
  Worker 不绑定自定义域名。
- 不使用 D1、支付或 Turnstile。仓库、issue、PR 和日志里不放密钥。

## 前端架构（`web/`）

### 页面

全站共用页头和页脚。页头是站名和导航。页脚是三个图标链接：

| 图标   | 地址                            |
| ------ | ------------------------------- |
| GitHub | `https://github.com/SongZihuan` |
| X      | `https://x.com/songzihuan0630`  |
| 邮箱   | `mailto:songzh0630@gmail.com`   |

| 路径              | 内容                        |
| ----------------- | --------------------------- |
| `/`               | Hero、活动面板、引导区      |
| `/office`         | 办公室                      |
| `/chat`           | 对话。链到示例长文          |
| `/projects`       | 项目                        |
| `/writing/anchor` | 示例长文「数字锚点」        |
| 其他路径          | `404.html`，HTTP 状态码 404 |

长文数据在 `web/app/lib/posts.ts`。页面清单、规范地址和 sitemap 正文在
`web/app/lib/pages.ts`。路由在 `web/app/routes.ts`。

`html` 的 `lang` 是 `zh-CN`。每个预渲染页面有自己的 `title`、`description` 和
`canonical`。`canonical` 使用 `site.url` 加路径，首页是
`https://song-zh.com/`。404 页带 `noindex`，不进入 sitemap。

`web/public/robots.txt` 允许抓取，并指向
`https://song-zh.com/sitemap.xml`。sitemap 在构建结束时写入
`web/build/client/sitemap.xml`，条目与 `pages` 一致。

### 前端模块

- `app/routes/`：页面组装和 `meta`。
- `app/components/layout/`：页头、页脚、整页框架。
- `app/components/sections/`：首页的 Hero、活动面板、引导区。
- `app/lib/`：页面清单、长文、meta、`apiFetch`。
- `app/app.css`：全站样式。
- `scripts/build/`：把预渲染的 `404/index.html` 挪成 `404.html`，删掉
  `__spa-fallback.html`，写 `_headers` 和 sitemap。

`fetch` 只出现在 `web/app/lib/api.ts`。当前页面不发请求。

样式是深色底、浅色字，使用系统字体。颜色定义在 `app.css`。

### 安全头

`_headers` 由 `web/scripts/build/headers.ts` 生成。页面 `Cache-Control` 是
`no-cache`。带内容哈希的 `/assets` 文件是一年 `immutable`。CSP
的脚本只允许本站；若预渲染 HTML 里有内联脚本，附上其 sha256。样式允许
`'unsafe-inline'`。不放行 Turnstile 或其他第三方脚本源。

## 后端架构（`api/`）

### 目标

只暴露 `/api/*`。`GET /api/health` 返回 `{"status":"ok"}`，状态码 200。未知的
`/api` 路径由 Hono 返回 404。健康检查不读取环境变量，也不访问外部服务。

### 模块

`api/src/health/` 注册健康检查。`api/src/app.ts` 组装 Hono 应用。`worker.ts` 把
`fetch` 交给这个应用。Vite 把它打成单文件 `api/dist/index.js`。

Worker 的 import 链不包含 `node:` 模块。`node.ts` 只在本地进程里使用。

## 仓库目录结构

```text
.
├─ web/                         # 前端 @huansite/web
│  ├─ app/
│  │  ├─ root.tsx、routes.ts、entry.server.tsx、app.css
│  │  ├─ routes/                # 页面
│  │  ├─ components/layout/     # 页头、页脚
│  │  ├─ components/sections/   # 首页三个区块
│  │  └─ lib/                   # 页面清单、长文、meta
│  ├─ public/                   # robots.txt、favicon.svg
│  ├─ scripts/build/            # 404、_headers、sitemap
│  ├─ config.json               # site.url、站名、三个外链
│  └─ package.json、vite.config.ts、react-router.config.ts
├─ api/                         # 后端 @huansite/api
│  ├─ src/
│  │  ├─ health/
│  │  ├─ app.ts
│  │  └─ worker.ts、node.ts
│  └─ package.json、vite.config.ts
├─ scripts/                     # 对构建产物的审计
│  └─ audit/                    # 静态服务、链接爬取、axe、Lighthouse
├─ tests/                       # 工作流、wrangler、爬取
├─ .github/workflows/           # test、preview、release、rollback
└─ package.json、wrangler.jsonc
```

## 构建与部署

`wrangler.jsonc` 的 `build.command`（`pnpm run build`）在上传前执行，产出：

- `web/build/client/`：预渲染页面和静态文件，由 Workers Static Assets 返回。
- `api/dist/index.js`：单文件 Worker。`main` 指向它，`no_bundle` 为 true。

`assets.run_worker_first` 只有 `["/api/*"]`。`html_handling` 是
`drop-trailing-slash`：目录页以无尾斜杠的地址返回 200，带尾斜杠的地址 307
到无尾斜杠。规范地址、sitemap 和页内链接都使用无尾斜杠。`not_found_handling` 是
`404-page`：没有对应文件的路径返回 `404.html`，状态码 404，不回退到首页。
`workers_dev` 为 false，`preview_urls` 为 true。`previews` 是空对象，因为
`wrangler preview` 要求有这个块；预览不另绑数据库或服务。没有 `routes`、
`services`、`d1_databases`。

Worker 名是 `huansite-web-v2`。

部署由 GitHub Actions 驱动。Cloudflare 的账号变量和令牌与 app-launch-kit
使用同一组名字：
`vars.CLOUDFLARE_ACCOUNT_ID`（工作流里有同一账号的回退值）和
`secrets.CLOUDFLARE_API_TOKEN`。

- **测试（`test.yml`）**：目标为 `main` 的 PR（含草稿）以及推送到 `main`。运行
  Biome、tsc、`node --test`、构建、对构建产物的审计，以及
  `wrangler deploy --dry-run`。不部署。`release.yml` 复用它。
- **预览（`preview.yml`）**：目标为 `main` 的同仓库非草稿 PR，部署为 Workers
  Previews `pr-<PR 号>`，把地址和 `/api/health` 探活结果写进 PR 评论。PR
  关闭、合并或转回草稿时执行 `wrangler preview delete`。fork 的 PR 不部署。
- **发布（`release.yml`）**：推送 `v*` tag 后，先确认该提交在 `origin/main`
  历史上，再复用 `test.yml`，然后 `wrangler deploy`。合入 `main` 不部署。打 tag
  前须维护者同意。
- **回滚（`rollback.yml`）**：手动运行，输入 `rollback` 才执行
  `wrangler rollback`。

## 构建产物检查

`pnpm run audit` 用本地静态服务打开 `web/build/client`，规则与 Workers Static
Assets 的 404 页一致：文件和 `index.html` 返回 200，其他路径返回 `404.html`
且状态码 404。

然后做三件事：

- **axe-core**：对每个预渲染页面和 404 响应跑规则，有 violation 即失败。
- **Lighthouse**：只跑 SEO 类别，分数低于 0.9 即失败。
- **链接爬取**：从首页跟随站内 `<a href>`，站内链接必须是
  200；再请求一个不存在的路径，必须是 404 且正文是 404 页。这是和
  siteone-crawler 同类的链接与 404 检查。同时核对
  `lang`、title、description、canonical、robots.txt 和 sitemap。
