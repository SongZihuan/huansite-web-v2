/**
 * 依赖输入：site-identity.ts、pages.ts、catalog.ts、posts.ts、contributions.ts 的只读数据结构与调用方文案。
 * 目标输出：1995-2005 风格官网共用的纯 UI 组件（整页外壳、面包屑、办公室横幅、项目表格、文章正文与目录、贡献热图）。
 * 任务边界：纯展示组件，不引入 three.js / R3F，不发网络请求，颜色和间距只通过 app.css 定义。
 */
export { type CrumbItem, RetroBreadcrumb } from './breadcrumb.tsx';
export { RetroContributionHeatmap } from './contribution-heatmap.tsx';
export { RetroHeroBanner } from './hero-banner.tsx';
export { RetroProjectTable } from './project-table.tsx';
export { type QuickLinkItem, RetroQuickLinks } from './quick-links.tsx';
export { RetroArticleBody, RetroArticleToc } from './retro-article.tsx';
export { RetroSiteLink } from './site-link.tsx';
export { RetroSiteShell } from './site-shell.tsx';
