/**
 * 依赖输入：长文路由传入的分节（lib/posts.ts）与目录条目。
 * 目标输出：长文正文（h2/h3 分节）与页内目录。
 * 任务边界：纯展示，不读数据、不写 meta。框架文案（「目录」）在 text.ts。
 */
export { ArticleBody } from './article-body.tsx';
export { ArticleToc } from './article-toc.tsx';
