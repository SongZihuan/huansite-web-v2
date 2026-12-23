import { Link, useLocation } from 'react-router';
import { ArticleTips } from '#/components/article/article-tips.tsx';
import { RetroBreadcrumb } from '#/components/site/breadcrumb.tsx';
import { RetroQuickLinks } from '#/components/site/quick-links.tsx';
import {
  RetroArticleBody,
  RetroArticleToc,
} from '#/components/site/retro-article.tsx';
import { formatChineseDate } from '#/lib/date.ts';
import {
  localeFromPathname,
  localizePathname,
  siteHref,
} from '#/lib/locale.ts';
import {
  codehuanFor,
  findPostFor,
  identityFor,
  localeFromRequest,
  postNeighborsFor,
} from '#/lib/locale-data.ts';
import { articleTimes, pageMeta } from '#/lib/meta.ts';
import {
  postDocumentTitle,
  postPath,
  postSeoTitle,
  tableOfContents,
  toPostSummary,
} from '#/lib/post-model.ts';
import { clipDisplayWidth, fitEnglishArticleTitle } from '#/lib/seo-text.ts';
import {
  articleStructuredData,
  type BreadcrumbEntry,
  breadcrumbStructuredData,
} from '#/lib/structured-data.ts';
import type { Route } from './+types/site-writing-post';
import { siteTextFor } from './site-copy.ts';
import { siteText } from './site-text.ts';

export function loader({ params, request }: Route.LoaderArgs) {
  const locale = localeFromRequest(request);
  const post = findPostFor(params.slug, locale);
  if (!post) {
    return {
      post: null,
      crumbs: [],
      toc: [],
      prev: null,
      next: null,
      structuredData: null,
    };
  }
  const { prev, next } = postNeighborsFor(post.slug, locale);
  const crumbs: readonly BreadcrumbEntry[] =
    locale === 'en'
      ? [
          { label: 'Home', to: '/en' },
          { label: 'Writing', to: '/en/writing' },
          { label: post.title, to: localizePathname(postPath(post), 'en') },
        ]
      : [
          { label: siteText.crumbHome, to: '/' },
          { label: siteText.crumbWriting, to: '/writing' },
          { label: post.title, to: postPath(post) },
        ];
  return {
    post,
    crumbs,
    toc: tableOfContents(post),
    prev: prev ? toPostSummary(prev) : null,
    next: next ? toPostSummary(next) : null,
    structuredData: [
      articleStructuredData(post, locale),
      breadcrumbStructuredData(crumbs),
    ],
  };
}

export function meta({ loaderData, location }: Route.MetaArgs) {
  const post = loaderData?.post;
  const locale = localeFromPathname(location.pathname);
  const identity = identityFor(locale);
  const text = siteTextFor(locale);
  if (!post) {
    return pageMeta({
      title: `404 ${text.notFoundTitle} - ${identity.name}`,
      description: text.notFoundSummary,
      path: '/404',
      index: false,
      locale,
    });
  }
  return pageMeta({
    title:
      locale === 'en'
        ? fitEnglishArticleTitle(postSeoTitle(post), identity.name)
        : postDocumentTitle(post, identity.name),
    description:
      locale === 'en'
        ? clipDisplayWidth(post.metaDescription, 160)
        : post.metaDescription,
    shortDescription: post.shortDescription,
    path: localizePathname(postPath(post), locale),
    type: 'article',
    article: articleTimes(post),
    structuredData: loaderData.structuredData ?? undefined,
    englishAvailable: post.enAvailable === true,
  });
}

export default function SiteWritingPost({ loaderData }: Route.ComponentProps) {
  const { post, toc, prev, next } = loaderData;
  const locale = localeFromPathname(useLocation().pathname);
  const siteText = siteTextFor(locale);
  const identity = identityFor(locale);
  const codehuan = codehuanFor(locale);
  if (!post) {
    return (
      <main id="content" tabIndex={-1} className="retro-main retro-notfound">
        <RetroBreadcrumb
          items={[
            { label: siteText.crumbHome, to: siteHref('/', locale) },
            { label: siteText.crumbWriting, to: siteHref('/writing', locale) },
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
              <Link to={siteHref('/writing', locale)}>
                {siteText.articleBackList}
              </Link>
            </li>
            <li>
              <Link to={siteHref('/', locale)}>{siteText.notFoundHome}</Link>
            </li>
          </ul>
        </div>
      </main>
    );
  }

  const crumbs: readonly BreadcrumbEntry[] = [
    { label: siteText.crumbHome, to: siteHref('/', locale) },
    { label: siteText.crumbWriting, to: siteHref('/writing', locale) },
    { label: post.title, to: siteHref(postPath(post), locale) },
  ];
  const publishedDisplay =
    locale === 'en' ? post.publishedAt : formatChineseDate(post.publishedAt);

  return (
    <div className="retro-cols retro-cols-article">
      <main id="content" tabIndex={-1} className="retro-main retro-article">
        <RetroBreadcrumb items={crumbs} />
        <article aria-labelledby="art-h">
          <h1 id="art-h" className="retro-pagetitle">
            {post.title}
          </h1>
          <p className="retro-artmeta">
            <span>
              {identity.legalName}
              {post.publishedAt && publishedDisplay ? (
                <>
                  {siteText.articlePublishedPrefix}
                  <time dateTime={post.publishedAt}>{publishedDisplay}</time>
                </>
              ) : null}
            </span>
          </p>
          <p className="retro-lead">{post.description}</p>
          <ArticleTips
            locale={locale}
            tips={post.tips}
            aiTranslated={post.aiTranslated}
            untranslatedFallback={locale === 'en' && post.enAvailable === false}
            chineseHref={localizePathname(postPath(post), 'zh')}
          />
          <RetroArticleBody
            slug={post.slug}
            lead={post.lead}
            sections={post.sections}
          />
          <p className="retro-artlicense">
            {siteText.articleLicensePrefix}
            {codehuan.licensing.articles}
            {siteText.articleLicenseSuffix}
          </p>
        </article>

        <div className="retro-postnav">
          {prev ? (
            <p>
              <span className="retro-postnav-lbl">
                {siteText.articlePrevLabel}
              </span>
              <Link to={siteHref(postPath(prev), locale)}>{prev.title}</Link>
            </p>
          ) : null}
          {next ? (
            <p>
              <span className="retro-postnav-lbl">
                {siteText.articleNextLabel}
              </span>
              <Link to={siteHref(postPath(next), locale)}>{next.title}</Link>
            </p>
          ) : null}
          <p>
            <Link to={siteHref('/writing', locale)}>
              {siteText.articleBackList}
            </Link>
          </p>
        </div>
      </main>

      <RetroArticleToc
        entries={toc}
        locale={locale}
        extra={
          <RetroQuickLinks
            heading={siteText.quickLinksHeading}
            links={codehuan.quickLinks}
          />
        }
      />
    </div>
  );
}
