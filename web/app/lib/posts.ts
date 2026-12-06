/**
 * 依赖输入：#posts（web/data/posts.json）里手写的长文。后端的 system prompt 也读这份文件。
 * 目标输出：长文列表、按 slug 查找，以及由 h2/h3 分节生成的页内目录。
 * 任务边界：只读数据和计算目录，不渲染界面。
 */
import data from '#posts' with { type: 'json' };

export type PostSection = {
  readonly id: string;
  readonly heading: string;
  readonly paragraphs: readonly string[];
  /** 可选的 h3 小节。 */
  readonly subsections?: readonly PostSection[];
};

export type Post = {
  readonly slug: string;
  readonly title: string;
  readonly description: string;
  readonly sections: readonly PostSection[];
};

export type TocEntry = {
  readonly id: string;
  readonly heading: string;
  readonly children: readonly TocEntry[];
};

export const posts: readonly Post[] = data.posts as readonly Post[];

export function findPost(slug: string | undefined): Post | undefined {
  return posts.find((post) => post.slug === slug);
}

export function postPath(post: Pick<Post, 'slug'>): string {
  return `/writing/${post.slug}`;
}

/** 两级目录：h2 是一级，h3 是二级。 */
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
