/**
 * 依赖输入：无数据文件依赖；由调用方传入文章对象或列表。
 * 目标输出：文章与文章摘要的类型定义、摘要提取、按发布日期排序、路径计算、最新日期与页内目录纯函数。
 * 任务边界：纯逻辑与类型模块，不导入 #posts，供客户端路由与组件复用。
 */
export type ArticleParagraph = {
  readonly type: 'paragraph';
  readonly text: string;
};

export type ArticleList = {
  readonly type: 'list';
  readonly ordered: boolean;
  readonly items: readonly string[];
};

export type ArticleBlock = ArticleParagraph | ArticleList;

export type PostSection = {
  readonly id: string;
  readonly heading: string;
  readonly blocks: readonly ArticleBlock[];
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
};

export type Post = PostSummary & {
  /** 第一个标题之前的段落和列表，不进目录。 */
  readonly lead?: readonly ArticleBlock[];
  readonly sections: readonly PostSection[];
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
  };
}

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

/** 所有文章中最新的更新或发布日期（YYYY-MM-DD），无有效日期时返回 null。 */
export function latestPostDate(items: readonly PostSummary[]): string | null {
  let latest: string | null = null;
  for (const post of items) {
    const date = post.updatedAt ?? post.publishedAt ?? null;
    if (date && (!latest || date > latest)) latest = date;
  }
  return latest;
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
