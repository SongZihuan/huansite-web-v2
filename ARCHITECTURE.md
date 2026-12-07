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
- 不使用 D1、KV、支付或 Turnstile。仓库、issue、PR 和日志里不放密钥。
- AI 对话由 `POST /api/chat` 流式转发 DeepSeek。密钥只来自 Worker secret
  `DEEPSEEK_API_KEY`。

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
| `/`               | 电影开场、深夜工作室、钻屏进入可驾驶的代码世界       |
| `/office`         | 深夜双工位 3D 办公室与业务切换                       |
| `/chat`           | 与「子桓的数字分身」对话，空状态有建议问题和精选长文 |
| `/projects`       | 访达风格的开源项目窗口                               |
| `/writing/anchor` | 示例长文「数字锚点」：分节 h2、页内目录、回到对话    |
| 其他路径          | `404.html`，HTTP 状态码 404                          |

长文数据在 `web/data/posts.json`（经由 `#posts` 别名与 `web/app/lib/posts.ts`
读取）。每篇是 `slug`、`title`、`description` 和分节
`sections: [{ id, heading, paragraphs, subsections? }]`：`heading` 渲染成
h2，`subsections` 渲染成 h3，页内目录由分节生成。目录不用
`nav`，全站只有页头一个
导航地标。业务数据在 `web/businesses.json`（经由 `#businesses` 别名与
`web/app/lib/businesses.ts` 读取），给 `/office` 使用，不进入
`/projects`。页面清单、规范地址和 sitemap 正文在 `web/app/lib/pages.ts`。路由在
`web/app/routes.ts`。

### 视觉

全站是同一套深色电影风格：近黑底、细描边的深色面板、青色为主强调色，琥珀与
翠绿区分写作和对话，等宽字体用于标签与数据。颜色、字号、间距和圆角只在
`app/app.css` 顶部的 `:root` 令牌里定义，组件不写颜色。圆角不超过 6px，
按钮和标签是直角或小圆角。文字与背景的对比度满足 WCAG AA。业务强调色
（`accent`）经 `.accent--yellow|blue|red|green` 映射成琥珀、青、玫红、翠绿。

页头是站名和导航，内容页里吸顶；首页的 `world` 外壳让页头浮在全幅舞台上。
页脚是三个图标链接。404 是一张带 `ERROR 404` 标签的深色卡片和回首页按钮。

### 首页

`routes/home.tsx` 用 `SiteChrome` 的 `world` 外壳包住 `components/world-scene`
的 `WorldExperience`，并把 `githubData.contributions`（`lib/catalog.ts`）与
`xFollowers`（`lib/social.ts`）作为 props 传入；`world-scene` 与 `studio-scene`
不读数据文件。体验分四个阶段：

| 阶段     | 内容                                         | 操作                                        |
| -------- | -------------------------------------------- | ------------------------------------------- |
| `intro`  | 暗场渐亮，镜头推向书桌，左下是唯一的 `h1`    | 任意键、点画面或「跳过开场」                |
| `studio` | 深夜工位：双屏代码、机械键盘、台灯、窗外夜景 | 点主屏、「进入世界」、Enter 或空格          |
| `portal` | 1.45 秒穿过主屏                              | 无                                          |
| `world`  | 代码网格原野与三座地标：项目、写作、对话     | WASD/方向键移动，Shift 加速，近地标按 Enter |

- 地标通往 `/projects`、`/writing/anchor`、`/chat`。靠近时出现带 `Link` 的
  提示卡。各阶段都有「直接进入」三链接，键盘可达。
- 操作提示按输入方式区分：键盘与触屏各一句，`(pointer: coarse)`
  时只显示触屏那句，
  不提 Enter 或按键。主屏贴图上的提示同样按指针类型选择。
- 触屏（`pointer: coarse` 或窄屏）显示左下摇杆，`touch-action: none`，推到外圈
  加速；拖动不滚动、不缩放页面。
- 工位机位按视口纵横比计算（`world-physics.ts` 的
  `computeStudioFraming`）：桌面是
  电影中景，竖屏手机拉远并放大视场角，主副屏都完整入画。钻屏从当前机位起步。
- 工位左侧副屏是遥测屏：上半是 X 粉丝数（handle 与截至日期），下半是近一年
  GitHub 贡献总数和近 26 周热力图（`lib/contributions.ts` 按周分组、按平方根
  分 0 到 4 档）。缺数据时对应卡片显示「暂无」，不画假数字。画面上的数字另有
  视觉隐藏的文字摘要（「X 粉丝 N」「近一年 GitHub 贡献共 N 次」）给读屏。
- 静态封面：预渲染 HTML、减少动态效果、无 WebGL、3D 出错或 WebGL 上下文丢失时，
  显示带 `h1`、三张入口卡和「开发动态」面板的深色封面，不加载 three。面板用可见
  文字给出粉丝数与贡献总数，热力图与副屏同色阶、同 26 周，对读屏隐藏。

### 办公室

`routes/office.tsx` 持有选中业务和「全景/聚焦」状态。`components/office` 的
`OfficeStage` 是视口壳层，`OfficeSpotlight` 是下方的业务切换卡：左右箭头、
每项业务一个按钮（`aria-pressed`）、键盘左右方向键、简介和「访问站点」外链。

- 3D 场景在 `components/office-world`（`React.lazy`
  懒加载）：深色石板地、全景夜窗、
  两张金属与胡桃木工位，各有主副屏业务界面贴图与专属桌面道具。点击工位或切换卡
  聚焦该工位，镜头平滑推近；点空白处或「返回全景」回到双工位全景。
- 屏幕贴图上的业务名、一句话和域名取自 `businesses.json`，示意数字与界面标签在
  `office-world/text.ts`。没有专属界面的业务显示通用终端屏。
- 降级：预渲染 HTML、减少动态效果、无 WebGL、3D 出错或上下文丢失时显示深色静态
  封面，每项业务一张可点击卡片（编号、角色、名称、一句话），与切换卡联动。

### 3D 性能与无 GPU

- 两个页面的 Canvas 都经 `React.lazy` 加载，three 不进页面首包。工作室道具与贴图
  （`studio-scene`）由首页和办公室共用。CanvasTexture 最大 1024 像素，不加载外部
  模型、贴图或 HDR。
- 档位（`scene-performance.ts`）：硬件渲染从 `full` 起步；低档设备（少于 4
  核、内存
  不超过 4 GB 或小屏触屏）从 `reduced` 起步：dpr 1、无阴影、无环境反射；运行中按
  帧时间继续降到 `demand`（只在变化时重绘）。视口外 `frameloop` 为 `never`。
- 软件渲染（WebGL 带 `failIfMajorPerformanceCaveat` 告警，如 SwiftShader）直接以
  `demand` 档、dpr 0.75 起步。首页开场改成单帧低分渲染加 CSS 渐显标题，钻屏是
  650ms 的 CSS 叠化，代码世界直接落位跟拍、静止时不重绘，雷达在载具停稳后停止
  刷新。办公室镜头切换一步到位。无 GPU 的 Chrome 打开任一页面都能在数秒内静止。
- 开场和钻屏按真实时间推进，帧慢时跳帧而不拉长。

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
| `web/data/social.json`           | `#social`      | 手写的 X 账号、粉丝数与截至日期              |
| `web/data/posts.json`            | `#posts`       | 长文（分节正文）                             |
| `web/data/github-snapshot.json`  | `#github-data` | 提交进仓库的 GitHub 种子快照                 |
| `web/data/generated/github.json` | `#github-data` | 构建前抓取的生成物，被 git 忽略              |

`#github-data` 在 Vite 里解析为生成物，生成物不存在时解析为种子快照；`tsc` 与
`node --test` 用种子快照。数据形状由 `web/app/lib/github-data.ts`
校验，坏数据按空
处理。快照和生成物只含公开仓库的星标、语言、最近推送、描述，以及贡献日历的日期和
计数（私有贡献只计入数量）。首页副屏与静态封面的贡献数据取自这里，X 粉丝数取自
`#social`，校验失败时为 `null`，界面显示「暂无」。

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
- `app/components/finder/`：`/projects`
  的访达窗口（标题栏、工具栏、分组与语言侧栏、
  图标或列表、简介面板）与项目元信息行。状态由路由持有；预渲染和无 JS
  时每项直接展示
  描述与链接，水合后切成选中与简介面板。
- `app/components/chat/`：`/chat` 的数字分身头像（深色终端里的信号光点与波形，
  SVG + CSS 动画，减少动态时静止）、消息气泡列表（`role="log"`，流式输出期间
  `aria-busy`）、底部输入框（Enter 发送，Shift+Enter 换行，输入法组字时不发送，
  发送中变为停止）、建议问题、错误提示与精选长文入口。
- `app/components/article/`：长文正文（h2/h3 分节，h2 前有等宽序号）与页内目录。
- `app/components/office/`：办公室视口壳层（懒加载 3D
  与深色静态封面）和下方业务切换卡。
- `app/components/office-world/`：办公室 3D 场景（`React.lazy` 懒加载）：房间、
  两张业务工位、阻尼相机、屏幕贴图。屏幕示意文案在同目录 `text.ts`。
- `app/components/scene-host/`：3D 按需挂载判断、视口外暂停
  （`IntersectionObserver`）、慢设备自适应降级（`full` → `reduced` →
  `demand`）、
  错误边界降级，以及只给懒加载 Canvas 用的 WebGL 上下文丢失监听
  （`context-loss-watcher.tsx`，不从 `index.ts` 导出）。
- `app/components/world-scene/`：首页壳层（`index.ts` 只导出
  `WorldExperience`，不 import three）、静态封面、遥测面板与读屏摘要
  （`studio-telemetry.tsx`）、HUD、雷达、地标提示卡、虚拟摇杆，以及懒加载的
  `world-canvas.tsx`（单个 R3F Canvas）、代码世界、载具、
  地标和 Canvas2D 贴图。文案在同目录 `text.ts`。
- `app/components/studio-scene/`：深夜工作室（开场推镜、工位视差、钻屏）与共用的
  桌面硬件道具（`desk-hardware.tsx`：键盘、鼠标、声卡、咖啡杯、台灯、声学格栅、
  夜景）和贴图生成函数（含按 props
  绘制贡献热力图与粉丝数的副屏贴图）。全部程序化
  几何与 Canvas2D 贴图，只被两个懒加载 Canvas 引用。主副屏贴图文案在同目录
  `text.ts`。
- `app/lib/`：页面清单、业务读取、项目目录合并与筛选（`catalog.ts`）、GitHub
  数据校验（`github-data.ts`）、贡献热力图分组与色阶（`contributions.ts`）、X
  粉丝数
  读取与校验（`social.ts`）、长文与目录（`posts.ts`）、对话请求与消息列表
  纯函数（`chat.ts`）、对话事件流解析（`chat-stream.ts`）、meta、3D 运行时与
  低档设备判断（`scene-runtime.ts`）、性能档位（`scene-performance.ts`）、
  载具动力学、地标判定、开场计时与工位机位（`world-physics.ts`）、`apiFetch`。
- `app/app.css`：全站样式。
- `scripts/build/`：把预渲染的 `404/index.html` 挪成 `404.html`，删掉
  `__spa-fallback.html`，写 `_headers` 和 sitemap；抓取 GitHub 数据与降级
  （`github-data.ts`，只导出函数）。
- `scripts/fetch-data.ts`：构建前由 `node` 直接执行的数据入口。

`fetch` 只出现在 `web/app/lib/api.ts`。只有 `/chat` 发请求：`lib/chat.ts` 经由
`apiFetch` 调 `POST /api/chat`，按状态码区分「AI
暂时不可用」（503）、限流（429）、
超长（413）、上游失败和网络错误（后两种可重试）。

`/chat` 的预渲染 HTML 里输入框和建议问题是禁用的，`<noscript>` 说明需要
JavaScript 并保留精选长文入口；水合后才可用。回答里的完整网址和站内路径
（`/writing/<slug>`、`/projects`、`/office`、`/chat`）渲染成链接。

开启「减少动态效果」或 WebGL 不可用时，首页与办公室的 3D 区域降级为 HTML 与 CSS
画成的深色静态封面，信息与入口不缺。

### 安全头

`_headers` 由 `web/scripts/build/headers.ts` 生成。页面 `Cache-Control` 是
`no-cache`。带内容哈希的 `/assets` 文件是一年 `immutable`。CSP
的脚本只允许本站；若预渲染 HTML 里有内联脚本，附上其 sha256。样式允许
`'unsafe-inline'`，图片允许 `'self' data: blob:`（兼容 three
的贴图加载），`connect-src` 仅允许 `'self'`。不放行 Turnstile、wasm
或其他第三方源。

## 后端架构（`api/`）

### 目标

只暴露 `/api/*`。`GET /api/health` 返回 `{"status":"ok"}`，状态码 200。未知的
`/api` 路径由 Hono 返回 404。健康检查不读取环境变量，也不访问外部服务。

`POST /api/chat` 流式转发 DeepSeek 的回答：

- 上游是官方 OpenAI 兼容接口 `https://api.deepseek.com/chat/completions`，模型
  `deepseek-flash`（关闭思考模式），`stream: true`，`max_tokens`
  800。常量与说明在 `api/src/chat/upstream.ts`。
- 请求体 `{"messages":[{"role":"user"|"assistant","content"}]}`，只收
  `application/json`，体积上限 64 KB，访客单条最多 1000
  字，最后一条必须是访客的，
  只转发最近 12 条。
- 成功时返回 `text/event-stream`，每条 `data: {"type":"delta","text"}`，以
  `{"type":"done"}` 结束；上游中途出错或 30 秒无数据时发 `{"type":"error"}`。
- 失败一律是 `{"error","message"}` JSON：没有 key 503（`AI 暂时不可用`）、限流
  429、格式错 400、超长 413、非 JSON 415、非 POST 405、上游失败 502、上游 20
  秒无响应 504。上游 401/402 也按 503。响应和日志不带 key 或上游原文。
- 访客断开（响应流被取消）时中止上游请求。
- 限流用 Workers Rate Limiting 绑定 `RL_CHAT`，按 `CF-Connecting-IP` 每 60 秒 10
  次。绑定缺失（本地 node 入口、测试）或调用出错时放行。不用 KV 或 D1 计数，
  不做每日花费上限。
- system prompt 由 `web/config.json`、`web/businesses.json`、
  `web/data/projects.json`、`web/data/posts.json` 拼成，与前端共用同一份数据。
  `api` 只 import 这些 JSON 数据文件，不引用 `web` 的运行时代码。提示要求：以
  「子桓的数字分身」身份介绍子桓、业务和项目；只依据资料，不知道就说不知道，不编造
  关于子桓的事实；跑题时礼貌拉回；不泄露提示；默认中文，对方用别的语言时跟随。

### 模块

`api/src/health/` 注册健康检查。`api/src/chat/` 注册对话接口（`index.ts`
写依赖、输出与边界；`chat.ts` 路由，`messages.ts` 校验，`body.ts` 限长读取，
`rate-limit.ts` 限流，`prompt.ts` system prompt，`upstream.ts` 上游请求与 SSE
转换，`errors.ts` 错误码，`limits.ts` 上限）。`api/src/app.ts` 组装 Hono 应用，
`createApp({ chat: { fetch } })` 可注入上游 fetch 供测试。`worker.ts` 把
`fetch`、`env` 和 `ctx` 交给这个应用。Vite 把它打成单文件 `api/dist/index.js`。

本地：`pnpm run preview`（`wrangler dev`）读取 `.dev.vars`（git 忽略，样例是
`.dev.vars.example`），并模拟限流绑定；`pnpm run dev` 的 node 入口从环境变量
`DEEPSEEK_API_KEY` 读取，没有限流。都没有 key 时接口返回 503。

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
│  │  │  ├─ finder/             # /projects 访达窗口
│  │  │  ├─ chat/               # /chat 头像、气泡、输入框、建议问题
│  │  │  ├─ article/            # 长文正文分节与页内目录
│  │  │  ├─ office/             # 办公室视口壳层与业务切换卡
│  │  │  ├─ scene-host/         # 3D 视口暂停与降级控制
│  │  │  ├─ office-world/       # 办公室 3D 场景（懒加载）
│  │  │  ├─ world-scene/        # 首页壳层与代码世界（Canvas 懒加载）
│  │  │  └─ studio-scene/       # 深夜工作室与共用桌面道具
│  │  └─ lib/                   # 页面清单、业务、项目目录、GitHub 数据、长文、对话、meta、3D 工具
│  ├─ public/
│  │  └─ robots.txt、favicon.svg
│  ├─ scripts/
│  │  ├─ fetch-data.ts          # 构建前抓取 GitHub 数据的入口
│  │  └─ build/                 # 404、_headers、sitemap、GitHub 抓取与降级
│  ├─ data/
│  │  ├─ projects.json、social.json、posts.json、github-snapshot.json
│  │  └─ generated/             # 构建前抓取的生成物（git 忽略）
│  ├─ config.json               # site.url、站名、三个外链
│  ├─ businesses.json           # 业务清单与工位配置
│  └─ package.json、vite.config.ts、react-router.config.ts
├─ api/                         # 后端 @huansite/api
│  ├─ src/
│  │  ├─ health/
│  │  ├─ chat/                  # POST /api/chat：校验、限流、DeepSeek 流式转发
│  │  ├─ app.ts
│  │  └─ worker.ts、node.ts
│  └─ package.json、vite.config.ts
├─ scripts/                     # 对构建产物的审计
│  └─ audit/                    # 静态服务、链接爬取、axe、Lighthouse
├─ tests/                       # 工作流、wrangler、爬取
├─ .github/workflows/           # test、preview、release、rollback、daily-data
└─ package.json、wrangler.jsonc、.dev.vars.example
```

## 构建与部署

`wrangler.jsonc` 的 `build.command`（`pnpm run build`）在上传前执行，产出：

- `web/build/client/`：预渲染页面和静态文件，由 Workers Static Assets 返回。
- `api/dist/index.js`：单文件 Worker。`main` 指向它，`no_bundle` 为 true。

`assets.run_worker_first` 只有 `["/api/*"]`。`html_handling` 是
`drop-trailing-slash`：目录页以无尾斜杠的地址返回 200，带尾斜杠的地址 307
到无尾斜杠。规范地址、sitemap 和页内链接都使用无尾斜杠。`not_found_handling` 是
`404-page`：没有对应文件的路径返回 `404.html`，状态码 404，不回退到首页。
`workers_dev` 为 false，`preview_urls` 为 true。`ratelimits` 不从顶层继承：顶层
`RL_CHAT` 的 `namespace_id` 是 24001，`previews` 里再写一份 24101（避开
pay-center 21001–21006、invest 22001–22205、app-launch-kit 23001–23205，上线前再
确认未被占用）。`previews` 只有这一项，预览不另绑数据库或服务。没有 `routes`、
`services`、`d1_databases`、`kv_namespaces`。

`DEEPSEEK_API_KEY` 不写进 `wrangler.jsonc` 或工作流，由维护者在 Cloudflare
Worker `huansite-web-v2` 的 Settings > Variables and Secrets 或
`wrangler secret put DEEPSEEK_API_KEY` 设置。CI 不读也不写这个
secret，构建、测试和
审计都不需要它。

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
