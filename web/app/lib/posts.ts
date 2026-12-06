export const posts = [
  {
    slug: 'anchor',
    title: '数字锚点',
    description: '一篇示例长文，说明每篇长文单独成页。',
    paragraphs: [
      '子桓把长文放在独立的页面上。这篇只是第一篇示例，用来占住地址。',
      '首页负责把人留下来。代码在 GitHub，短想法在 X。这篇页面只把一件事说完。',
      '后面的长文仍然一篇一个地址。地址里的 slug 决定这一页是哪一篇。',
    ],
  },
] as const;

export type Post = (typeof posts)[number];

export function findPost(slug: string | undefined): Post | undefined {
  return posts.find((post) => post.slug === slug);
}
