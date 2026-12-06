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

| 路径              | 内容                                                 |
| ----------------- | ---------------------------------------------------- |
| `/`               | 3D 玩具桌面 Hero、贡献热力图、精选项目、业务、引导区 |
| `/office`         | 3D 玩具办公室与业务工位切换                          |
| `/chat`           | 对话。链到示例长文                                   |
| `/projects`       | 访达风格的开源项目窗口                               |
| `/writing/anchor` | 示例长文「数字锚点」                                 |
| 其他路径          | `404.html`，HTTP 状态码 404                          |

长文数据在 `web/app/lib/posts.ts`。业务数据在 `web/businesses.json`（经由
`#businesses` 别名与 `web/app/lib/businesses.ts` 读取），给首页卡片和 `/office`
使用，不进入 `/projects`。页面清单、规范地址和 sitemap 正文在
`web/app/lib/pages.ts`。路由在 `web/app/routes.ts`。

`html` 的 `lang` 是 `zh-CN`。每个预渲染页面有自己的 `title`、`description` 和
`canonical`。`canonical` 使用 `site.url` 加路径，首页是
`https://song-zh.com/`。404 页带 `noindex`，不进入 sitemap。

`web/public/robots.txt` 允许抓取，并指向
`https://song-zh.com/sitemap.xml`。sitemap 在构建结束时写入
`web/build/client/sitemap.xml`，条目与 `pages` 一致。

### 数据

手写数据放在 `web/data/`，代码只经由别名读取：

| 文件                             | 别名           | 内容                                         |
| -------------------------------- | -------------- | -------------------------------------------- |
| `web/data/projects.json`         | `#projects`    | 公开仓库白名单：仓库名、中文名、一句话、分类 |
| `web/data/social.json`           | `#social`      | 手写的 X 账号与粉丝数                        |
| `web/data/github-snapshot.json`  | `#github-data` | 提交进仓库的 GitHub 种子快照                 |
| `web/data/generated/github.json` | `#github-data` | 构建前抓取的生成物，被 git 忽略              |

`#github-data` 在 Vite 里解析为生成物，生成物不存在时解析为种子快照；`tsc` 与
`node --test` 用种子快照。数据形状由 `web/app/lib/github-data.ts`
校验，坏数据按空
处理。快照和生成物只含公开仓库的星标、语言、最近推送、描述，以及贡献日历的日期和
计数。

`pnpm run build` 先跑 `build:data`（`web/scripts/fetch-data.ts`）再构建前端：

- 有 `GITHUB_TOKEN` 时用 GraphQL 抓近一年贡献日历；没有就跳过日历。白名单仓库用
  REST 公开接口抓，有 token 就带上。每个请求 10 秒超时。
- 每一部分独立降级：抓到用新的，失败或缺 token
  时用上一次的数据（先找生成物，再找
  种子快照），都没有就留空。退出码总是 0，失败只打一行不含 token 的告警。
- `pnpm run data:snapshot` 在全部抓取成功时同时覆盖种子快照。

### 前端模块

- `app/routes/`：页面组装和 `meta`。
- `app/components/layout/`：页头、页脚、整页框架。
- `app/components/sections/`：首页的
  Hero（含滚动收进共用页头）、活动面板（积木热力图与 X
  粉丝数）、精选项目、业务卡片、引导区。
- `app/components/finder/`：`/projects`
  的访达窗口（标题栏、工具栏、分组与语言侧栏、
  图标或列表、简介面板）与项目元信息行。状态由路由持有；预渲染和无 JS
  时每项直接展示
  描述与链接，水合后切成选中与简介面板。
- `app/components/office/`：办公室 3D 视口壳层与下方业务切换卡。
- `app/components/scene-host/`：3D
  按需挂载判断、视口外暂停（`IntersectionObserver`）、慢设备自适应降级（`full` →
  `reduced` → `demand`）与错误边界降级。
- `app/components/hero-scene/`：首页 3D 玩具桌面场景（`React.lazy`
  懒加载，自定义无 WASM 彩球弹跳与鼠标排斥，实时方向光阴影）。
- `app/components/office-scene/`：办公室 3D 场景与工位交互（`React.lazy`
  懒加载，带软阴影与相机平滑聚焦，按需模式下仅镜头移动时重绘）。
- `app/components/models/`：由 `gltfjsx --types` 整理生成的 CC0
  家具与角色模型组件。
- `app/lib/`：页面清单、业务读取、项目目录合并与筛选（`catalog.ts`）、GitHub
  数据
  校验（`github-data.ts`）、热力图分周与色阶（`contributions.ts`）、X 粉丝数
  （`social.ts`）、长文、meta、3D 运行时与性能降级判断、`apiFetch`。
- `app/app.css`：全站样式。
- `scripts/build/`：把预渲染的 `404/index.html` 挪成 `404.html`，删掉
  `__spa-fallback.html`，写 `_headers` 和 sitemap；抓取 GitHub 数据与降级
  （`github-data.ts`，只导出函数）。
- `scripts/fetch-data.ts`：构建前由 `node` 直接执行的数据入口。

`fetch` 只出现在 `web/app/lib/api.ts`。当前页面不发业务接口请求。

样式为亮色玩具风：天蓝白云、暖木桌面、饱和玩具色与圆润卡片，颜色、字号和间距
全部定义在 `app.css`。开启「减少动态效果」或 WebGL 不可用时，3D 区域降级为
`web/public/images/` 下的静态 WebP 图与文字。

### 安全头

`_headers` 由 `web/scripts/build/headers.ts` 生成。页面 `Cache-Control` 是
`no-cache`。带内容哈希的 `/assets` 文件是一年 `immutable`。CSP
的脚本只允许本站；若预渲染 HTML 里有内联脚本，附上其 sha256。样式允许
`'unsafe-inline'`，图片允许 `'self' data: blob:`（兼容 glTF
贴图解析），`connect-src` 仅允许 `'self'`。不放行 Turnstile、wasm
或其他第三方源。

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
│  │  ├─ components/
│  │  │  ├─ layout/             # 页头、页脚
│  │  │  ├─ sections/           # 首页三个区块
│  │  │  ├─ finder/             # /projects 访达窗口
│  │  │  ├─ office/             # 办公室视口壳层与业务切换卡
│  │  │  ├─ scene-host/         # 3D 视口暂停与降级控制
│  │  │  ├─ hero-scene/         # 首页 3D 玩具桌面（懒加载）
│  │  │  ├─ office-scene/       # 办公室 3D 场景（懒加载）
│  │  │  └─ models/             # gltfjsx 生成的 CC0 模型组件
│  │  └─ lib/                   # 页面清单、业务、项目目录、GitHub 数据、长文、meta、3D 工具
│  ├─ public/
│  │  ├─ models/                # 精简 CC0 .glb 模型、共享贴图与 README
│  │  ├─ images/                # 减少动态/无 WebGL 静态 WebP 降级图
│  │  └─ robots.txt、favicon.svg
│  ├─ scripts/
│  │  ├─ fetch-data.ts          # 构建前抓取 GitHub 数据的入口
│  │  └─ build/                 # 404、_headers、sitemap、GitHub 抓取与降级
│  ├─ data/
│  │  ├─ projects.json、social.json、github-snapshot.json
│  │  └─ generated/             # 构建前抓取的生成物（git 忽略）
│  ├─ config.json               # site.url、站名、三个外链
│  ├─ businesses.json           # 业务清单与工位配置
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
├─ .github/workflows/           # test、preview、release、rollback、daily-data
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
- **每日数据（`daily-data.yml`）**：每天 UTC 20:17 定时和手动运行。用
  `actions/cache` 恢复上次的生成物，用 Actions 自带的 `secrets.GITHUB_TOKEN`
  抓数据并保存缓存，再跑检查、测试、构建、审计和
  `deploy --dry-run`。只有仓库变量 `DAILY_DEPLOY_ENABLED` 为 `true` 且运行在
  `main` 上时才 `wrangler deploy`，默认
  关闭，关闭时在 job summary 写明「每日部署未启用」。不打 tag、不新增 Secret。
  预览构建同样拿到 `secrets.GITHUB_TOKEN`，抓取失败回退到种子快照。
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
