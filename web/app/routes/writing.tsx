import { ArticleBody, ArticleToc } from '#/components/article/index.ts';
import { StoryPanel } from '#/components/story-hud/index.ts';
import { pageMeta } from '#/lib/meta.ts';
import { findPost, postPath, tableOfContents } from '#/lib/posts.ts';
import config from '#config';
import { useStoryContext } from './story-context.ts';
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

/** 在前台旁打开的长文阅读面板。关闭回到对话。 */
export default function Writing({ params }: { params: { slug?: string } }) {
  const { go } = useStoryContext();
  const post = findPost(params.slug);
  const close = () => go('/chat');
  if (!post) {
    return (
      <StoryPanel
        variant="writing"
        labelledBy="not-found-title"
        onClose={close}
      >
        <section className="not-found">
          <p className="kicker">{text.notFoundCode}</p>
          <h1 id="not-found-title">{text.notFoundTitle}</h1>
          <p>{text.notFoundSummary}</p>
          <a className="cta-link" href="/">
            {text.notFoundHome}
          </a>
        </section>
      </StoryPanel>
    );
  }
  return (
    <StoryPanel variant="writing" labelledBy="article-title" onClose={close}>
      <article className="article">
        <div className="article-head">
          <a className="article-back" href="/chat">
            <span aria-hidden="true">←</span> {text.writingBack}
          </a>
          <h1 id="article-title">{post.title}</h1>
        </div>
        <ArticleToc entries={tableOfContents(post)} />
        <div className="article-body">
          <ArticleBody lead={post.lead} sections={post.sections} />
        </div>
      </article>
    </StoryPanel>
  );
}
