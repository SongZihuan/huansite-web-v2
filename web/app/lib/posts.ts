/**
 * 依赖输入：#posts（content-generated/posts.json）里同步后的文章。
 * 目标输出：文章列表、文章摘要列表、按发布日期排序后的列表与按 slug 查找，并重新导出 post-model.ts 的纯函数。
 * 任务边界：只做数据加载与查询，不渲染界面。仅由构建期 loader、预渲染清单、sitemap/llms 与测试引用，
 * 客户端组件应从 post-model.ts 引用类型与纯函数。
 */
import data from '#posts' with { type: 'json' };
import {
  type Post,
  type PostSummary,
  sortPostsByDate,
  toPostSummary,
} from './post-model.ts';

export {
  HOME_LATEST_POSTS_LIMIT,
  latestPostDate,
  officePostPath,
  type Post,
  type PostSection,
  type PostSummary,
  postDocumentTitle,
  postModifiedAt,
  postPath,
  postSeoTitle,
  selectHomeLatestPosts,
  sortPostsByDate,
  type TocEntry,
  tableOfContents,
  toPostSummary,
} from './post-model.ts';

export const posts: readonly Post[] = (data.posts as readonly Post[]).map(
  (post) => ({
    ...post,
    featured: post.featured === true,
  }),
);

export const sortedPosts: readonly Post[] = sortPostsByDate(posts);

export const postSummaries: readonly PostSummary[] = posts.map(toPostSummary);

export const sortedPostSummaries: readonly PostSummary[] =
  sortedPosts.map(toPostSummary);

export const featuredPosts: readonly Post[] = sortedPosts.filter(
  (post) => post.featured,
);

export function findPost(slug: string | undefined): Post | undefined {
  return posts.find((post) => post.slug === slug);
}

export function postNeighbors(slug: string): {
  readonly prev: Post | null;
  readonly next: Post | null;
} {
  const index = sortedPosts.findIndex((post) => post.slug === slug);
  if (index < 0) return { prev: null, next: null };
  return {
    prev: sortedPosts[index - 1] ?? null,
    next: sortedPosts[index + 1] ?? null,
  };
}
