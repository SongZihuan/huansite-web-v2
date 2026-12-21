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
