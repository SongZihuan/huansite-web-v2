/**
 * 依赖输入：文章路由传入的分节（lib/posts.ts）与目录条目。
 * 目标输出：文章正文（导语、h2/h3 分节与 Markdown）与页内目录。
 * 任务边界：纯展示，不读数据、不写 meta。框架文案（「目录」）在 text.ts。
 */
export { ArticleBody } from './article-body.tsx';
export { ArticleToc } from './article-toc.tsx';
