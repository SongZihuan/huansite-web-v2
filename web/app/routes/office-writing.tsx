import { ArticleBody, ArticleToc } from '#/components/article/index.ts';
import {
  isStoryPanelHidden,
  StoryPanel,
} from '#/components/story-hud/story-panel.tsx';
import { articleTimes, pageMeta } from '#/lib/meta.ts';
import { officePostPath, postPath } from '#/lib/post-model.ts';
import { findPost, tableOfContents } from '#/lib/posts.ts';
import { siteIdentity } from '#/lib/site-identity.ts';
import { DEFAULT_OG_IMAGE } from '#/lib/site-meta.ts';
import type { Route } from './+types/office-writing';
import { text } from './office-text.ts';
import { useStoryContext } from './story-context.ts';

export function loader({ params }: Route.LoaderArgs) {
  const post = findPost(params.slug);
  if (!post) return { post: null, toc: [] };
  return { post, toc: tableOfContents(post) };
}

export function meta({ loaderData }: Route.MetaArgs) {
  const post = loaderData?.post;
  if (!post) {
    return pageMeta({
      title: `${text.notFoundTitle} - ${siteIdentity.name}`,
      description: text.notFoundSummary,
      path: '/404',
      index: false,
    });
  }
  return pageMeta({
    title: `${post.title} - 办公室 - ${siteIdentity.name}`,
    description: post.metaDescription,
    shortDescription: post.shortDescription,
    path: officePostPath(post),
    canonicalPath: postPath(post),
    type: 'article',
    image: DEFAULT_OG_IMAGE,
    article: articleTimes(post),
  });
}

/** 3D 办公室前台旁打开的文章阅读面板。关闭回到前台对话。 */
export default function OfficeWriting({ loaderData }: Route.ComponentProps) {
  const { go, panelAutoFocus, layerPhase } = useStoryContext();
  const { post, toc } = loaderData;
  const panelHidden = isStoryPanelHidden(layerPhase);
  const close = () => go('/office/chat');
  if (!post) {
    return (
      <StoryPanel
        variant="writing"
        labelledBy="not-found-title"
        autoFocus={panelAutoFocus}
        hidden={panelHidden}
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
    <StoryPanel
      variant="writing"
      labelledBy="article-title"
      autoFocus={panelAutoFocus}
      hidden={panelHidden}
      onClose={close}
    >
      <article className="article">
        <div className="article-head">
          <a className="article-back" href="/office/chat">
            <span aria-hidden="true">←</span> {text.writingBack}
          </a>
          <h1 id="article-title">{post.title}</h1>
        </div>
        <ArticleToc entries={toc} />
        <div className="article-body">
          <ArticleBody
            slug={post.slug}
            lead={post.lead}
            sections={post.sections}
          />
        </div>
      </article>
    </StoryPanel>
  );
}
