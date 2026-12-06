# huansite-web-v2

子桓的个人网站。规范地址是 `https://song-zh.com`。架构见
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
| `pnpm run deploy:dry-run` | 只检查顶层配置，不上线            |

发布：Pull Request 可以有预览；合入 `main` 只跑检查；推送 `v*` tag 且该提交已在
`main` 历史上，才部署生产。打 tag 前须维护者同意。回滚用 `wrangler rollback`。
