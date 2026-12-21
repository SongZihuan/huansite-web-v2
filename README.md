# huansite-web-v2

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
CI 必须用 Actions Secret `CONTENT_DEPLOY_KEY` 检出该内容仓的 `main`。
缺少密钥或拉取失败时工作流直接失败。

发布：Pull Request 可以有预览；合入 `main` 会先跑检查并上传 Worker
版本到固定预览地址
（不部署生产）；推送 `v*` tag 且该提交已在 `main` 历史上，才部署生产。打 tag
前须维护者同意。回滚用 `wrangler rollback`。
