/**
 * 依赖输入：#posts（web/data/posts.json；Vite 打包期由插件裁剪为仅含元数据字段，不含正文）。
 * 目标输出：轻量文章元数据列表（slug、title、description、publishedAt、updatedAt）、按日期排序与路径计算。
 * 任务边界：供首页、文章列表、/office 路由映射与对话推荐文章使用，避免将全部文章正文打进首屏包。
 */
import data from '#posts' with { type: 'json' };

export type PostSummary = {
  readonly slug: string;
  readonly title: string;
  readonly description: string;
  readonly publishedAt?: string;
  readonly updatedAt?: string;
};

const rawPosts = data.posts as readonly PostSummary[];

export const postSummaries: readonly PostSummary[] = rawPosts.map((post) => ({
  slug: post.slug,
  title: post.title,
  description: post.description,
  ...(post.publishedAt ? { publishedAt: post.publishedAt } : {}),
  ...(post.updatedAt ? { updatedAt: post.updatedAt } : {}),
}));

/** 按发布日期降序排列文章元数据（无日期排在后面，同日期保持原顺序）。 */
export function sortPostSummariesByDate<T extends PostSummary>(
  items: readonly T[],
): T[] {
  return items
    .map((post, index) => ({ post, index }))
    .sort((a, b) => {
      const aDate = a.post.publishedAt ?? '';
      const bDate = b.post.publishedAt ?? '';
      if (aDate === bDate) return a.index - b.index;
      return bDate.localeCompare(aDate);
    })
    .map((entry) => entry.post);
}

export const sortedPostSummaries: readonly PostSummary[] =
  sortPostSummariesByDate(postSummaries);

export function hasPost(slug: string | undefined): boolean {
  return postSummaries.some((post) => post.slug === slug);
}

export function postPath(post: Pick<PostSummary, 'slug'>): string {
  return `/writing/${post.slug}`;
}

export function officePostPath(post: Pick<PostSummary, 'slug'>): string {
  return `/office/writing/${post.slug}`;
}
