import { useLocation } from 'react-router';
import { ArticleBody, ArticleToc } from '#/components/article/index.ts';
import {
  isStoryPanelHidden,
  StoryPanel,
} from '#/components/story-hud/story-panel.tsx';
import { localeFromPathname } from '#/lib/locale.ts';
import { identityFor } from '#/lib/locale-data.ts';
import { articleTimes, pageMeta } from '#/lib/meta.ts';
import { officePostPath, postPath } from '#/lib/post-model.ts';
import { findPost, tableOfContents } from '#/lib/posts.ts';
import { siteIdentity } from '#/lib/site-identity.ts';
import { DEFAULT_OG_IMAGE } from '#/lib/site-meta.ts';
import { withOfficeLocale } from '#/lib/story-route.ts';
import type { Route } from './+types/office-writing';
import { text } from './office-text.ts';
import { useStoryContext } from './story-context.ts';

export function loader({ params }: Route.LoaderArgs) {
  const post = findPost(params.slug);
  if (!post) return { post: null, toc: [] };
  return { post, toc: tableOfContents(post) };
}

export function meta({ loaderData, location }: Route.MetaArgs) {
  const post = loaderData?.post;
  const locale = localeFromPathname(location.pathname);
  if (!post) {
    return pageMeta({
      title: `${text.notFoundTitle} - ${siteIdentity.name}`,
      description: text.notFoundSummary,
      path: '/404',
      index: false,
    });
  }
  const officeLabel = locale === 'en' ? 'Office' : '办公室';
  const name = locale === 'en' ? identityFor('en').name : siteIdentity.name;
  return pageMeta({
    title: `${post.title} - ${officeLabel} - ${name}`,
    description: post.metaDescription,
    shortDescription: post.shortDescription,
    path: withOfficeLocale(officePostPath(post), location.pathname),
    canonicalPath: postPath(post),
    type: 'article',
    image: DEFAULT_OG_IMAGE,
    article: articleTimes(post),
    englishAvailable: post.enAvailable,
  });
}

/** 3D 办公室前台旁打开的文章阅读面板。关闭回到前台对话。 */
export default function OfficeWriting({ loaderData }: Route.ComponentProps) {
  const { go, panelAutoFocus, layerPhase } = useStoryContext();
  const { post, toc } = loaderData;
  const panelHidden = isStoryPanelHidden(layerPhase);
  const pathname = useLocation().pathname;
  const locale = localeFromPathname(pathname);
  const close = () => go(withOfficeLocale('/office/chat', pathname));
  if (!post) {
    return (
      <StoryPanel
        variant="writing"
        labelledBy="not-found-title"
        autoFocus={panelAutoFocus}
        hidden={panelHidden}
        locale={locale}
        onClose={close}
      >
        <section className="not-found">
          <p className="kicker">{text.notFoundCode}</p>
          <h1 id="not-found-title">{text.notFoundTitle}</h1>
          <p>{text.notFoundSummary}</p>
          <a className="cta-link" href={withOfficeLocale('/', pathname)}>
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
      locale={locale}
      onClose={close}
    >
      <article className="article">
        <div className="article-head">
          <a
            className="article-back"
            href={withOfficeLocale('/office/chat', pathname)}
          >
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
