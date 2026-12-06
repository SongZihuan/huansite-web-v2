import { SiteChrome } from '#/components/layout/site-chrome.tsx';
import { pageMeta } from '#/lib/meta.ts';
import { findPost } from '#/lib/posts.ts';
import config from '#config';
import { text } from './text.ts';

export function meta({ params }: { params: { slug?: string } }) {
  const post = findPost(params.slug);
  if (!post) {
    return pageMeta({
      title: `${text.notFoundTitle} - 子桓`,
      description: text.notFoundSummary,
      path: '/404',
      index: false,
    });
  }
  return pageMeta({
    title: `${post.title} - ${config.site.name}`,
    description: post.description,
    path: `/writing/${post.slug}`,
  });
}

export default function Writing({ params }: { params: { slug?: string } }) {
  const post = findPost(params.slug);
  if (!post) {
    return (
      <SiteChrome currentPath="/writing" variant="narrow">
        <section className="toy-panel">
          <h1>{text.notFoundTitle}</h1>
          <p>{text.notFoundSummary}</p>
        </section>
      </SiteChrome>
    );
  }
  return (
    <SiteChrome currentPath={`/writing/${post.slug}`} variant="narrow">
      <article className="article-card">
        <h1>{post.title}</h1>
        {post.paragraphs.map((paragraph) => (
          <p key={paragraph}>{paragraph}</p>
        ))}
      </article>
    </SiteChrome>
  );
}
