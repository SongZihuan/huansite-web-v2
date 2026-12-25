/**
 * 依赖输入：无数据文件依赖；由调用方传入文章对象或列表。
 * 目标输出：文章与文章摘要的类型定义、摘要提取、按发布日期排序、首页最新文章截取、路径计算、页面标题与修改日期、
 *   最新日期与页内目录纯函数。
 * 任务边界：纯逻辑与类型模块，不导入 #posts，供客户端路由与组件复用。
 */
export type PostSection = {
  readonly id: string;
  readonly heading: string;
  readonly markdown: string;
  /** 可选的 h3 小节。 */
  readonly subsections?: readonly PostSection[];
};

export type PostSummary = {
  readonly slug: string;
  readonly title: string;
  readonly description: string;
  /** 可选发布与更新日期（YYYY-MM-DD），用于结构化数据与 sitemap。 */
  readonly publishedAt?: string;
  readonly updatedAt?: string;
  /** 可选分类，用于 /writing 分类目录。 */
  readonly category?: string;
  /** 英文列表用来标记暂无英文稿。 */
  readonly enAvailable?: boolean;
};

export type Post = PostSummary & {
  /** 页面 title 与分享卡用的完整标题，缺省用 title（页面 h1 仍是 title）。 */
  readonly seoTitle?: string;
  /** 长描述：meta description、JSON-LD 与 llms.txt。可见导语仍是 description。 */
  readonly metaDescription: string;
  /** 短描述：og:description 与 twitter:description。 */
  readonly shortDescription: string;
  /** 第一个标题之前的 Markdown，不进目录。 */
  readonly lead?: string;
  readonly featured: boolean;
  readonly sections: readonly PostSection[];
  /** 人工提示，如文章过时提醒。 */
  readonly tips?: readonly string[];
  /** 英文稿是否由模型辅助翻译。 */
  readonly aiTranslated?: boolean;
  /** 是否已有英文稿。 */
  readonly enAvailable?: boolean;
};

export type TocEntry = {
  readonly id: string;
  readonly heading: string;
  readonly children: readonly TocEntry[];
};

export function toPostSummary(post: PostSummary): PostSummary {
  return {
    slug: post.slug,
    title: post.title,
    description: post.description,
    ...(post.publishedAt ? { publishedAt: post.publishedAt } : {}),
    ...(post.updatedAt ? { updatedAt: post.updatedAt } : {}),
    ...(post.category ? { category: post.category } : {}),
    ...(post.enAvailable === false ? { enAvailable: false } : {}),
  };
}

/** 官网首页「最新文章」区块展示的篇数上限。 */
export const HOME_LATEST_POSTS_LIMIT = 3;

/** 按发布日期降序排列文章（无日期排在后面，同日期保持原顺序）。 */
export function sortPostsByDate<T extends PostSummary>(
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

/** 按发布日期降序截取首页「最新文章」展示列表。 */
export function selectHomeLatestPosts<T extends PostSummary>(
  items: readonly T[],
  limit = HOME_LATEST_POSTS_LIMIT,
): T[] {
  return sortPostsByDate(items).slice(0, limit);
}

/** 所有文章中最新的更新或发布日期（YYYY-MM-DD），无有效日期时返回 null。 */
export function latestPostDate(items: readonly PostSummary[]): string | null {
  let latest: string | null = null;
  for (const post of items) {
    const date = post.updatedAt ?? post.publishedAt ?? null;
    if (date && (!latest || date > latest)) latest = date;
  }
  return latest;
}

/** 页面 title 与分享卡使用的文章标题：有 seoTitle 用 seoTitle，否则用 title。 */
export function postSeoTitle(post: Pick<Post, 'title' | 'seoTitle'>): string {
  return post.seoTitle ?? post.title;
}

/** 文章页的 document title：「文章标题 - 站名」。 */
export function postDocumentTitle(
  post: Pick<Post, 'title' | 'seoTitle'>,
  siteName: string,
): string {
  return `${postSeoTitle(post)} - ${siteName}`;
}

/** article:modified_time 与 dateModified：没有真实的修改时间时等于发布日期。 */
export function postModifiedAt(
  post: Pick<PostSummary, 'publishedAt' | 'updatedAt'>,
): string | undefined {
  return post.updatedAt ?? post.publishedAt;
}

export function postPath(post: Pick<PostSummary, 'slug'>): string {
  return `/writing/${post.slug}`;
}

export function officePostPath(post: Pick<PostSummary, 'slug'>): string {
  return `/office/writing/${post.slug}`;
}

/** 两级目录：h2 是一级，h3 是二级。lead 不出现在目录里。 */
export function tableOfContents(post: Pick<Post, 'sections'>): TocEntry[] {
  return post.sections.map((section) => ({
    id: section.id,
    heading: section.heading,
    children: (section.subsections ?? []).map((sub) => ({
      id: sub.id,
      heading: sub.heading,
      children: [],
    })),
  }));
}

/** 没有 category 的文章归入的分类名。 */
export const UNCATEGORIZED = '未分类';

export type PostCategorySummary = {
  readonly category: string;
  readonly count: number;
};

function categoryOf(post: PostSummary): string {
  return post.category?.trim() || UNCATEGORIZED;
}

/**
 * 按分类统计文章篇数，分类顺序按首次出现顺序；
 * 所有文章都没有分类时返回空数组，表示不展示分类目录。
 */
export function postCategorySummaries(
  posts: readonly PostSummary[],
): PostCategorySummary[] {
  if (posts.every((post) => !post.category?.trim())) return [];
  const counts = new Map<string, number>();
  for (const post of posts) {
    const category = categoryOf(post);
    counts.set(category, (counts.get(category) ?? 0) + 1);
  }
  return [...counts.entries()].map(([category, count]) => ({
    category,
    count,
  }));
}

/** 按分类筛选文章，保持传入顺序；分类为空或不存在时返回全部。 */
export function filterPostsByCategory<T extends PostSummary>(
  posts: readonly T[],
  category: string | null,
): T[] {
  if (!category) return [...posts];
  const known = posts.some((post) => categoryOf(post) === category);
  if (!known) return [...posts];
  return posts.filter((post) => categoryOf(post) === category);
}

/**
 * 当前选中的文章分类：预渲染与首次水合时 hydrated 为 false，一律返回 null（全部），
 * 与预渲染 HTML 保持一致；挂载后再按查询参数筛选。
 */
export function activeWritingCategory(
  requested: string | null,
  categories: readonly PostCategorySummary[],
  hydrated: boolean,
): string | null {
  if (!hydrated || !requested) return null;
  return categories.some((item) => item.category === requested)
    ? requested
    : null;
}

/** 分类目录链接：全部指向 /writing，其余带 ?category= 查询参数。 */
export function writingCategoryPath(category: string | null): string {
  return category
    ? `/writing?category=${encodeURIComponent(category)}`
    : '/writing';
}
