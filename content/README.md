# @huansite/content

内容加载层的内部工作区包，供 `web`、`api` 与根目录脚本通过包名引用：

- `vite-plugin.ts`：Vite 插件，把 `#posts`、`#business`
  等内容别名解析到构建生成物。
- `register.ts`：Node 模块解析钩子，作用与 Vite 插件相同，用于
  typegen、测试和本地入口。
- `*.d.ts`：各内容别名的类型声明，供类型检查使用。
- `stubs/`：本地占位数据，仅在生成物缺失且允许占位时使用。

实际内容（文章、项目、业务等原文）维护在独立内容仓，构建前同步生成到仓库根级
`content-generated/`，本包不存放内容原文。

引用方式：

- Vite
  配置：`import { contentModulesPlugin } from '@huansite/content/vite-plugin';`
- Node 入口：`NODE_OPTIONS=--import=@huansite/content/register`
- 占位数据：`package.json` 的 `imports` 中写
  `"@huansite/content/stubs/posts.json"`

## 内容同步

- `scripts/sync-content.ts`：构建前同步内容仓的入口，由
  `pnpm --filter @huansite/content run sync-content` 执行。读取
  `HUANSITE_CONTENT_DIR` 或 `--content-dir`，写入仓库根级 `content-generated/`
  与 `web/public/writing/<slug>/` 配图；未设置或内容仓文件
  不齐时以非 0 退出。内容仓不必包含 `stats/`；同步写出空的 `github.json`，
  GitHub 统计由 `web/scripts/fetch-data.ts` 在构建前抓取。
- `scripts/content-sync.ts`：同步实现，经由 `@huansite/content/content-sync`
  导出给 `web/scripts/fetch-data.ts`。
- `scripts/content-parser.ts`：内容仓文件的解析与校验。文章 frontmatter 可选
  `tips`（字符串数组，空白项丢弃）与 `aiTranslated`（布尔值）。

## 双语内容

内容仓根目录的中文文件保持原样。英文为可选增量：

- `en/profile.yml`、`en/codehuan.yml`、`en/website.yml`、`en/business.yml`、
  `en/projects.yml`：存在则解析后写入 `content-generated/en.json`。字段规则与
  中文相同；`en/business.yml` 的 `status` 使用英文枚举
  `Live`、`In development`、`Discontinued`；`en/website.yml` 可以省略 `filing`；
  缺失时对应字段为 `null`，不阻断同步。
- `posts/<slug>/index.en.md`：存在且非草稿则进入 `en.json` 的 `posts`，中文
  `posts.json` 里该篇 `enAvailable` 为 `true`；缺失或为草稿则记入
  `missingPosts`，`enAvailable` 为 `false`。后续英文文章页据此展示中文原文与缺译
  提示，并排除出英文 sitemap 与 hreflang。

`huansite-content v0.1.0` 这类只有中文的内容仓可以照常同步。
