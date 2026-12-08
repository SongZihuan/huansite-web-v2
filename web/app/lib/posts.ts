/**
 * 依赖输入：#posts（web/data/posts.json）里手写的文章。后端的 system prompt 也读这份文件。
 * 目标输出：文章列表、按发布日期排序后的列表、按 slug 查找，以及由 h2/h3 分节生成的页内目录。
 * 任务边界：只读数据和计算目录，不渲染界面。lead 是第一个标题之前的正文，不进目录。
 * 正文块是段落或列表。
 */
import data from '#posts' with { type: 'json' };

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

export type Post = {
  readonly slug: string;
  readonly title: string;
  readonly description: string;
  /** 可选发布与更新日期（YYYY-MM-DD），用于结构化数据与 sitemap。 */
  readonly publishedAt?: string;
  readonly updatedAt?: string;
  /** 第一个标题之前的段落和列表，不进目录。 */
  readonly lead?: readonly ArticleBlock[];
  readonly sections: readonly PostSection[];
};

export type TocEntry = {
  readonly id: string;
  readonly heading: string;
  readonly children: readonly TocEntry[];
};

export const posts: readonly Post[] = data.posts as readonly Post[];

/** 按发布日期降序排列文章（无日期排在后面，同日期保持原顺序）。 */
export function sortPostsByDate(items: readonly Post[]): Post[] {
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

export const sortedPosts: readonly Post[] = sortPostsByDate(posts);

/** 所有文章中最新的更新或发布日期（YYYY-MM-DD），无有效日期时返回 null。 */
export function latestPostDate(items: readonly Post[]): string | null {
  let latest: string | null = null;
  for (const post of items) {
    const date = post.updatedAt ?? post.publishedAt ?? null;
    if (date && (!latest || date > latest)) latest = date;
  }
  return latest;
}

export function findPost(slug: string | undefined): Post | undefined {
  return posts.find((post) => post.slug === slug);
}

export function postPath(post: Pick<Post, 'slug'>): string {
  return `/writing/${post.slug}`;
}

export function officePostPath(post: Pick<Post, 'slug'>): string {
  return `/office/writing/${post.slug}`;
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
