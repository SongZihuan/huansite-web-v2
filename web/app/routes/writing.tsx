import { ArticleBody, ArticleToc } from '#/components/article/index.ts';
import { SiteChrome } from '#/components/layout/site-chrome.tsx';
import { pageMeta } from '#/lib/meta.ts';
import { findPost, postPath, tableOfContents } from '#/lib/posts.ts';
import config from '#config';
import { text } from './text.ts';

export function meta({ params }: { params: { slug?: string } }) {
  const post = findPost(params.slug);
  if (!post) {
    return pageMeta({
      title: `${text.notFoundTitle} - ${config.site.name}`,
      description: text.notFoundSummary,
      path: '/404',
      index: false,
    });
  }
  return pageMeta({
    title: `${post.title} - ${config.site.name}`,
    description: post.description,
    path: postPath(post),
  });
}

export default function Writing({ params }: { params: { slug?: string } }) {
  const post = findPost(params.slug);
  if (!post) {
    return (
      <SiteChrome currentPath="/writing" variant="narrow">
        <section className="not-found" aria-labelledby="not-found-title">
          <div className="not-found-grid" aria-hidden="true" />
          <p className="kicker">{text.notFoundCode}</p>
          <h1 id="not-found-title">{text.notFoundTitle}</h1>
          <p>{text.notFoundSummary}</p>
          <a className="cta-link" href="/">
            {text.notFoundHome}
          </a>
        </section>
      </SiteChrome>
    );
  }
  return (
    <SiteChrome currentPath={postPath(post)} variant="narrow">
      <article className="article">
        <div className="article-head">
          <a className="article-back" href="/chat">
            <span aria-hidden="true">←</span> {text.writingBack}
          </a>
          <h1>{post.title}</h1>
        </div>
        <ArticleToc entries={tableOfContents(post)} />
        <div className="article-body">
          <ArticleBody sections={post.sections} />
        </div>
      </article>
    </SiteChrome>
  );
}
