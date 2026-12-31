# Huansite Web v2

代码小桓，小桓的个人网站。规范地址是 `https://song-zh.com`。架构见
[ARCHITECTURE.md](ARCHITECTURE.md)。

技术栈：Node.js 24、pnpm 12、TypeScript、Hono、React 19、React Router
8（构建期预渲染，`ssr: false`）、Vite 8、Biome。单个 Cloudflare Worker
`huansite-web-v2` 托管静态资源，只有 `/api/*` 进入 Worker。

```text
浏览器 → huansite-web-v2 Worker
          ├─ 静态资源 → web/build/client
          └─ /api/* → Hono
```

## 命令

```bash
pnpm install
pnpm run check
pnpm test
pnpm run build
pnpm run dev
```

| 命令                      | 作用                              |
| ------------------------- | --------------------------------- |
| `pnpm run check`          | Biome 与 tsc                      |
| `pnpm test`               | `node --test`                     |
| `pnpm run build`          | 预渲染页面和单文件 Worker         |
| `pnpm run audit`          | 对构建产物做无障碍、SEO、链接检查 |
| `pnpm run dev`            | 本地前端和 API                    |
| `pnpm run preview`        | `wrangler dev`，读 `.dev.vars`    |
| `pnpm run deploy:dry-run` | 只检查顶层配置，不上线            |

仓库是 pnpm workspace，包含 `web`（`@huansite/web`）、`api`（`@huansite/api`）、
`config`（`@huansite/config`，全站共享的 `config.json` 与 `privacy.json`）和
`content`（`@huansite/content`，内容加载插件、类型声明、本地占位数据与内容同步脚本）。
`web` 与 `api` 通过 `workspace:*` 依赖共享包。

AI 对话需要 `DEEPSEEK_API_KEY`：本地复制 `.dev.vars.example` 为 `.dev.vars`
后填写；线上是 Worker secret。没有 key 时 `/api/chat` 返回 503。

本地构建必须设置 `HUANSITE_CONTENT_DIR`。可以指向私有内容仓
`huansite-content`，也可以指向仓库自带的脱敏示例目录
`tests/fixtures/sample-content`。相对路径按仓库根目录解析。未设置、目录不存在或缺少必需文件时，
`content/scripts/sync-content.ts` 会报错并以非 0 退出。
PR 预览工作流（`preview.yml`）、生产发布工作流（`release.yml`）
与每日刷新工作流（`daily-refresh.yml`）必须使用 Actions Secret
`CONTENT_DEPLOY_KEY` 检出私有内容仓，再切到 `origin/main` 历史上最新的 `v*`
tag：生产发布与每日刷新只选正式 tag（`vX.Y.Z`），PR 预览含预发布 tag。
缺少密钥、拉取失败，或找不到内容仓 tag 时直接失败。
主分支预览工作流（`main-preview.yml`）同样必须使用该密钥，并取内容仓最新 `v*`
tag（含预发布）；手动运行时可用输入 `content-tag` 指定内容仓 tag。
缺少密钥或拉取失败时直接失败。
代码检查与测试工作流（`test.yml`）未配置 `CONTENT_DEPLOY_KEY` 时
（例如外部 fork 的 PR）自动回退到仓内示例内容
`tests/fixtures/sample-content`。已配置密钥但拉取失败时仍直接失败。

## 架构：公开代码仓 + 私有内容仓

本仓库只放站点代码、构建脚本和共享配置。文章、项目、业务、个人介绍等实际内容
维护在独立的私有内容仓 `huansite-content` 中，构建前由 `@huansite/content`
的同步脚本读取 `HUANSITE_CONTENT_DIR` 指向的目录，生成 `content-generated/`，
再由内容别名（`#posts`、`#projects` 等）注入前端与 API。

没有私有内容仓时，可以使用仓库自带的脱敏示例内容
`tests/fixtures/sample-content`，其结构与内容仓协议一致，人物、品牌和业务均为虚构示例。

## 没有私有内容仓时的本地使用

```bash
pnpm install
export HUANSITE_CONTENT_DIR="$PWD/tests/fixtures/sample-content"
pnpm run check   # Biome 与 tsc
pnpm test        # node --test
pnpm run build   # 预渲染页面和单文件 Worker
pnpm run dev     # 本地前端和 API
```

`content/stubs/` 是生成物缺失时的最小占位数据，只用于类型与解析兜底，
本地运行和测试请优先使用示例内容目录。

## 许可证

代码以 [MIT License](LICENSE)
发布。站点内容、文章、品牌名称与图片不在此许可范围内。

发布：Pull Request 可以有预览；合入 `main` 会先跑检查并上传 Worker
版本到固定预览地址（不部署生产）。预览 = 代码 `main` + 内容仓最新 `v*` tag
（含 `v0.2.4-rc.1` 这类预发布）；内容仓推送 `main` 不会刷新预览。生产 =
最新正式代码 tag（`vX.Y.Z`）+ 最新正式内容 tag，预发布 tag 不上生产：推送 `v*`
tag 且该提交已在 `main` 历史上、且是正式版本，才部署生产。打 tag
前须维护者同意。需要回滚时由维护者手动执行 `wrangler rollback`。
