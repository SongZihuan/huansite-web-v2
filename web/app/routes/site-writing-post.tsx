import { Link } from 'react-router';
import { RetroBreadcrumb } from '#/components/site/breadcrumb.tsx';
import {
  RetroArticleBody,
  RetroArticleToc,
} from '#/components/site/retro-article.tsx';
import { formatChineseDate } from '#/lib/date.ts';
import { pageMeta } from '#/lib/meta.ts';
import { postPath } from '#/lib/post-model.ts';
import {
  findPost,
  postNeighbors,
  tableOfContents,
  toPostSummary,
} from '#/lib/posts.ts';
import { postOgImagePath } from '#/lib/site-meta.ts';
import { articleStructuredData } from '#/lib/structured-data.ts';
import config from '#config';
import type { Route } from './+types/site-writing-post';
import { siteText } from './site-text.ts';

export function loader({ params }: Route.LoaderArgs) {
  const post = findPost(params.slug);
  if (!post) {
    return {
      post: null,
      toc: [],
      prev: null,
      next: null,
      structuredData: null,
    };
  }
  const { prev, next } = postNeighbors(post.slug);
  return {
    post,
    toc: tableOfContents(post),
    prev: prev ? toPostSummary(prev) : null,
    next: next ? toPostSummary(next) : null,
    structuredData: articleStructuredData(post),
  };
}

export function meta({ loaderData }: Route.MetaArgs) {
  const post = loaderData?.post;
  if (!post) {
    return pageMeta({
      title: `404 ${siteText.notFoundTitle} - ${config.site.name}`,
      description: siteText.notFoundSummary,
      path: '/404',
      index: false,
    });
  }
  return pageMeta({
    title: `${post.title} - ${config.site.name}`,
    description: post.description,
    path: postPath(post),
    type: 'article',
    image: postOgImagePath(post),
    imageAlt: `${post.title} - ${config.site.name}`,
    structuredData: loaderData.structuredData ?? undefined,
  });
}

export default function SiteWritingPost({ loaderData }: Route.ComponentProps) {
  const { post, toc, prev, next } = loaderData;
  if (!post) {
    return (
      <main id="content" tabIndex={-1} className="retro-main retro-notfound">
        <RetroBreadcrumb
          items={[
            { label: siteText.crumbHome, to: '/' },
            { label: siteText.crumbWriting, to: '/writing' },
            { label: siteText.crumbNotFound },
          ]}
        />
        <div className="retro-nf-box">
          <p className="retro-nf-code" aria-hidden="true">
            404
          </p>
          <h1 className="retro-pagetitle">{siteText.notFoundTitle}</h1>
          <p>{siteText.notFoundSummary}</p>
          <ul className="retro-nf-links">
            <li>
              <Link to="/writing">{siteText.articleBackList}</Link>
            </li>
            <li>
              <Link to="/">{siteText.notFoundHome}</Link>
            </li>
          </ul>
        </div>
      </main>
    );
  }

  const publishedDisplay = formatChineseDate(post.publishedAt);

  return (
    <div className="retro-cols retro-cols-article">
      <main id="content" tabIndex={-1} className="retro-main retro-article">
        <RetroBreadcrumb
          items={[
            { label: siteText.crumbHome, to: '/' },
            { label: siteText.crumbWriting, to: '/writing' },
            { label: post.title },
          ]}
        />
        <article aria-labelledby="art-h">
          <h1 id="art-h" className="retro-pagetitle">
            {post.title}
          </h1>
          <p className="retro-artmeta">
            <span>{config.site.name}</span>
            {post.publishedAt && publishedDisplay ? (
              <time dateTime={post.publishedAt}>
                {siteText.articlePublishedPrefix}
                {publishedDisplay}
              </time>
            ) : null}
          </p>
          <p className="retro-lead">{post.description}</p>
          <RetroArticleBody lead={post.lead} sections={post.sections} />
          <p className="retro-artlicense">{siteText.articleLicenseNote}</p>
        </article>

        <div className="retro-postnav">
          {prev ? (
            <p>
              <span className="retro-postnav-lbl">
                {siteText.articlePrevLabel}
              </span>
              <Link to={postPath(prev)}>{prev.title}</Link>
            </p>
          ) : null}
          {next ? (
            <p>
              <span className="retro-postnav-lbl">
                {siteText.articleNextLabel}
              </span>
              <Link to={postPath(next)}>{next.title}</Link>
            </p>
          ) : null}
          <p>
            <Link to="/writing">{siteText.articleBackList}</Link>
          </p>
        </div>
      </main>

      <RetroArticleToc entries={toc} />
    </div>
  );
}
