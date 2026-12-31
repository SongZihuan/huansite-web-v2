import { Fragment, type ReactNode } from 'react';
import { Link, useLocation } from 'react-router';
import { RetroContributionHeatmap } from '#/components/site/contribution-heatmap.tsx';
import { RetroHeroBanner } from '#/components/site/hero-banner.tsx';
import { RetroQuickLinks } from '#/components/site/quick-links.tsx';
import { RetroSiteLink } from '#/components/site/site-link.tsx';
import { businessAnchorId } from '#/lib/business-utils.ts';
import { projectAnchorId } from '#/lib/catalog-utils.ts';
import {
  buildContributionHeatmap,
  HOME_HEAT_WEEKS,
} from '#/lib/contributions.ts';
import { localeFromPathname, siteHref } from '#/lib/locale.ts';
import {
  businessCatalogFor,
  codehuanFor,
  featuredBusinessesFor,
  featuredPostsFor,
  featuredProjectsFor,
  homeLatestPostSummariesFor,
  identityFor,
  localeFromRequest,
} from '#/lib/locale-data.ts';
import { staticPageMeta } from '#/lib/meta.ts';
import { splitParagraphs } from '#/lib/paragraphs.ts';
import { postPath } from '#/lib/post-model.ts';
import { homeBusinessUrl } from '#/lib/referral-url.ts';
import { githubStats } from '#/lib/stats.ts';
import type { Route } from './+types/site-home';
import { siteTextFor } from './site-copy.ts';
import { siteTextEn } from './site-text-en.ts';

function formatHeatmapAriaLabel(
  rangeLabel: string,
  text: ReturnType<typeof siteTextFor>,
): string {
  if (!rangeLabel) return text.recentHeatmapLabel;
  const rangeText = rangeLabel.replace(' — ', ` ${text.recentHeatmapTo} `);
  return `${text.recentHeatmapLabel}${text.recentHeatmapComma}${rangeText}`;
}

/** 公告链接：站内路径沿用站内链接规则（办公室整页跳转），外链在新窗口打开。 */
function AnnouncementLink(props: {
  href: string;
  children: ReactNode;
  newWindowLabel: string;
}) {
  if (/^https?:\/\//.test(props.href)) {
    return (
      <a href={props.href} target="_blank" rel="noopener noreferrer">
        {props.children}
        <span className="retro-sr-only">{props.newWindowLabel}</span>
      </a>
    );
  }
  return <RetroSiteLink href={props.href}>{props.children}</RetroSiteLink>;
}

export function loader({ request }: Route.LoaderArgs) {
  const locale = localeFromRequest(request);
  const codehuan = codehuanFor(locale);
  const contributions = githubStats.contributions;
  return {
    locale,
    introParagraphs: splitParagraphs(codehuan.intro),
    facts: {
      space: codehuan.name,
      owner: codehuan.owner,
      receptionist: codehuan.receptionist.name,
      location: codehuan.location,
    },
    businesses: businessCatalogFor(locale).map((item) => ({
      id: item.id,
      name: item.name,
      tagline: item.tagline,
      url: homeBusinessUrl(item.id, item.url),
    })),
    posts: homeLatestPostSummariesFor(locale),
    featuredProjects: featuredProjectsFor(locale).map((item) => ({
      repo: item.repo,
      name: item.name,
      summary: item.summary,
    })),
    featuredBusinesses: featuredBusinessesFor(locale).map((item) => ({
      id: item.id,
      name: item.name,
      tagline: item.tagline,
    })),
    featuredPosts: featuredPostsFor(locale).map((post) => ({
      slug: post.slug,
      title: post.title,
    })),
    announcements: codehuan.announcements,
    contacts: codehuan.contacts,
    quickLinks: codehuan.quickLinks,
    recent: {
      totalStars: githubStats.totalStars ?? null,
      contributionTotal: contributions?.total ?? null,
      heatmap: buildContributionHeatmap(contributions, HOME_HEAT_WEEKS),
    },
  };
}

export function meta({ location }: Route.MetaArgs) {
  return staticPageMeta(location.pathname);
}

export default function SiteHome({ loaderData }: Route.ComponentProps) {
  const locale = localeFromPathname(useLocation().pathname);
  const siteText = siteTextFor(locale);
  const identity = identityFor(locale);
  const href = (path: string) => siteHref(path, locale);
  const {
    introParagraphs,
    facts,
    businesses,
    posts,
    featuredProjects: projects,
    featuredBusinesses: businessesFeatured,
    featuredPosts: postsFeatured,
    announcements,
    contacts,
    quickLinks,
    recent,
  } = loaderData;

  return (
    <div className="retro-cols">
      <main id="content" tabIndex={-1} className="retro-main">
        <h1 className="retro-home-title">
          {locale === 'en'
            ? siteTextEn.homeHeading
            : `${identity.legalName}${siteText.homeHeadingSuffix}`}
        </h1>

        <RetroHeroBanner
          locale={locale}
          label={siteText.heroHandwriting}
          srSuffix={siteText.heroSrSuffix}
          href={siteHref('/office', locale)}
        />

        <section className="retro-intro" aria-labelledby="intro-h">
          <h2 id="intro-h">{siteText.introHeading}</h2>
          {introParagraphs.map((paragraph) => (
            <p key={paragraph}>{paragraph}</p>
          ))}
          <table className="retro-facts">
            <tbody>
              <tr>
                <th scope="row">{siteText.factSpace}</th>
                <td>{facts.space}</td>
              </tr>
              <tr>
                <th scope="row">{siteText.factLead}</th>
                <td>{facts.owner}</td>
              </tr>
              <tr>
                <th scope="row">{siteText.factFrontdesk}</th>
                <td>{facts.receptionist}</td>
              </tr>
              <tr>
                <th scope="row">{siteText.factLocation}</th>
                <td>{facts.location}</td>
              </tr>
            </tbody>
          </table>
        </section>

        {businesses.length > 0 ? (
          <section className="retro-news" data-analytics-placement="businesses">
            <h2 id="biz-h">{siteText.businessHeading}</h2>
            <ul>
              {businesses.map((item) => (
                <li key={item.id}>
                  <div className="retro-news-head">
                    <a
                      className="retro-news-t"
                      href={item.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      data-analytics-target={item.id}
                    >
                      {item.name}
                      <span aria-hidden="true"> ↗</span>
                      <span className="retro-sr-only">
                        {siteText.externalNewWindow}
                      </span>
                    </a>
                  </div>
                  <span className="retro-news-d">{item.tagline}</span>
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        <section className="retro-news" aria-labelledby="news-h">
          <h2 id="news-h">{siteText.latestWritingHeading}</h2>
          <ul>
            {posts.map((post, index) => (
              <li key={post.slug}>
                <div className="retro-news-head">
                  <Link className="retro-news-t" to={href(postPath(post))}>
                    {post.title}
                  </Link>
                  {index === 0 ? (
                    <span className="retro-badge">{siteText.badgeNew}</span>
                  ) : null}
                  {post.publishedAt ? (
                    <time
                      className="retro-news-date"
                      dateTime={post.publishedAt}
                    >
                      {post.publishedAt}
                    </time>
                  ) : null}
                </div>
                <span className="retro-news-d">{post.description}</span>
              </li>
            ))}
          </ul>
          <p className="retro-more">
            <Link to={href('/writing')}>
              <strong>{siteText.allWritingMore}</strong>
            </Link>
          </p>
        </section>
      </main>

      <aside className="retro-left" aria-label={siteText.leftProjectsLabel}>
        <section className="retro-box" aria-labelledby="biz-feat-h">
          <div id="biz-feat-h" className="retro-box-title">
            {siteText.leftBusinessesHeading}
          </div>
          <ul>
            {businessesFeatured.map((item) => (
              <li key={item.id}>
                <Link
                  to={href(`/businesses#${businessAnchorId(item.id)}`)}
                  title={item.tagline}
                >
                  {item.name}
                </Link>
              </li>
            ))}
          </ul>
          <p className="retro-more">
            <Link to={href('/businesses')}>{siteText.allBusinessesMore}</Link>
          </p>
        </section>

        <section className="retro-box" aria-labelledby="proj-h">
          <div id="proj-h" className="retro-box-title">
            {siteText.leftProjectsHeading}
          </div>
          <ul>
            {projects.map((item) => (
              <li key={item.repo}>
                <Link
                  to={href(`/projects#${projectAnchorId(item.repo)}`)}
                  title={item.summary}
                >
                  {item.name}
                </Link>
              </li>
            ))}
          </ul>
          <p className="retro-more">
            <Link to={href('/projects')}>{siteText.allProjectsMore}</Link>
          </p>
        </section>

        <section className="retro-box" aria-labelledby="feat-h">
          <div id="feat-h" className="retro-box-title">
            {siteText.leftWritingHeading}
          </div>
          <ul>
            {postsFeatured.map((post) => (
              <li key={post.slug}>
                <Link to={href(postPath(post))}>{post.title}</Link>
              </li>
            ))}
          </ul>
          <p className="retro-more">
            <Link to={href('/writing')}>{siteText.allWritingMore}</Link>
          </p>
        </section>
      </aside>

      <aside className="retro-right" aria-label={siteText.rightAsideLabel}>
        {announcements.length > 0 ? (
          <section className="retro-box" aria-labelledby="notice-h">
            <div id="notice-h" className="retro-box-title">
              {siteText.noticeHeading}
            </div>
            <ul>
              {announcements.map((item) => (
                <li key={item.text}>
                  {item.url ? (
                    item.linkLabel ? (
                      <>
                        {item.text}{' '}
                        <AnnouncementLink
                          href={item.url}
                          newWindowLabel={siteText.externalNewWindow}
                        >
                          {item.linkLabel}
                        </AnnouncementLink>
                      </>
                    ) : (
                      <AnnouncementLink
                        href={item.url}
                        newWindowLabel={siteText.externalNewWindow}
                      >
                        {item.text}
                      </AnnouncementLink>
                    )
                  ) : (
                    item.text
                  )}
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        <section className="retro-box" aria-labelledby="recent-h">
          <div id="recent-h" className="retro-box-title">
            {siteText.recentHeading}
          </div>
          <div className="retro-recent">
            <dl className="retro-stats">
              <div className="retro-stat">
                <dt className="retro-stat-label">{siteText.recentStars}</dt>
                <dd className="retro-stat-value">
                  {recent.totalStars ?? siteText.recentEmpty}
                </dd>
              </div>
              <div className="retro-stat">
                <dt className="retro-stat-label">
                  {siteText.recentContributions}
                </dt>
                <dd className="retro-stat-value">
                  {recent.contributionTotal ?? siteText.recentEmpty}
                </dd>
              </div>
            </dl>
            {recent.heatmap ? (
              <RetroContributionHeatmap
                heatmap={recent.heatmap}
                ariaLabel={formatHeatmapAriaLabel(
                  recent.heatmap.rangeLabel,
                  siteText,
                )}
              />
            ) : null}
          </div>
        </section>

        <RetroQuickLinks
          heading={siteText.quickLinksHeading}
          headingId="help-h"
          links={quickLinks}
        />

        <section className="retro-box" id="contact" aria-labelledby="contact-h">
          <div id="contact-h" className="retro-box-title">
            {siteText.contactHeading}
          </div>
          <dl>
            {contacts.items.map((item) => (
              <Fragment key={item.name}>
                <dt>{item.name}</dt>
                <dd>
                  {item.link ? (
                    <RetroSiteLink href={item.link}>{item.value}</RetroSiteLink>
                  ) : (
                    item.value
                  )}
                </dd>
              </Fragment>
            ))}
          </dl>
          <p>{contacts.tips}</p>
        </section>
      </aside>
    </div>
  );
}
