import { Link } from 'react-router';
import { RetroContributionHeatmap } from '#/components/site/contribution-heatmap.tsx';
import { RetroHeroBanner } from '#/components/site/hero-banner.tsx';
import { backgroundProfile } from '#/lib/background.ts';
import { businesses } from '#/lib/businesses.ts';
import { catalog, catalogCategories, githubData } from '#/lib/catalog.ts';
import { categoryAnchorId, projectAnchorId } from '#/lib/catalog-utils.ts';
import {
  buildContributionHeatmap,
  HOME_HEAT_WEEKS,
} from '#/lib/contributions.ts';
import { pageMeta } from '#/lib/meta.ts';
import { postPath } from '#/lib/post-model.ts';
import { sortedPostSummaries } from '#/lib/posts.ts';
import { staticPageByPath } from '#/lib/site-meta.ts';
import { xFollowers } from '#/lib/social.ts';
import config from '#config';
import type { Route } from './+types/site-home';
import { siteText } from './site-text.ts';

const page = staticPageByPath('/');
const githubOwner = config.site.github.split('/').pop() ?? 'SongZihuan';

function formatHeatmapAriaLabel(
  rangeLabel: string,
  total: number | null,
): string {
  if (total === null) {
    const rangeText = rangeLabel.replace(
      ' — ',
      ` ${siteText.recentHeatmapTo} `,
    );
    return rangeLabel
      ? `${siteText.recentHeatmapLabel}${siteText.recentHeatmapComma}${rangeText}`
      : siteText.recentHeatmapLabel;
  }
  const totalText = `${siteText.recentHeatmapTotalPrefix}${total}${siteText.recentHeatmapTotalSuffix}`;
  if (!rangeLabel) {
    return `${siteText.recentHeatmapLabel}${siteText.recentHeatmapComma}${totalText}`;
  }
  const rangeText = rangeLabel.replace(' — ', ` ${siteText.recentHeatmapTo} `);
  return `${siteText.recentHeatmapLabel}${siteText.recentHeatmapComma}${rangeText}${siteText.recentHeatmapComma}${totalText}`;
}

export function loader() {
  const contributions = githubData.contributions;
  return {
    location: backgroundProfile.location,
    xHandle: xFollowers
      ? `@${xFollowers.handle}`
      : `@${config.site.x.split('/').pop() ?? 'songzihuan0630'}`,
    businesses: businesses.map((item) => ({
      id: item.id,
      name: item.name,
      tagline: item.tagline,
      url: item.url,
    })),
    posts: sortedPostSummaries,
    featuredProjects: catalog.slice(0, 12).map((item) => ({
      id: item.id,
      repo: item.repo,
      name: item.name,
      description: item.description,
    })),
    topCategories: catalogCategories(catalog)
      .slice(0, 10)
      .map((cat) => ({
        category: cat.category,
        count: cat.count,
      })),
    recent: {
      followers: xFollowers?.followers ?? null,
      contributionTotal: contributions?.total ?? null,
      heatmap: buildContributionHeatmap(contributions, HOME_HEAT_WEEKS),
    },
  };
}

export const meta = () =>
  pageMeta({
    title: page?.title ?? `${config.site.name} - 独立开发、开源项目与文章`,
    description: page?.description ?? '',
    path: '/',
    image: page?.ogImage,
    imageAlt: page?.ogImageAlt,
  });

export default function SiteHome({ loaderData }: Route.ComponentProps) {
  const { name, person, email, github, x } = config.site;
  const {
    location,
    xHandle,
    businesses: homeBusinesses,
    posts,
    featuredProjects,
    topCategories,
    recent,
  } = loaderData;

  return (
    <div className="retro-cols">
      <main id="content" tabIndex={-1} className="retro-main">
        <h1 className="retro-sr-only">{siteText.homeSrHeading}</h1>

        <RetroHeroBanner
          heading={siteText.heroHeading}
          srSuffix={siteText.heroSrSuffix}
          href="/office"
        />

        <section className="retro-intro" aria-labelledby="intro-h">
          <h2 id="intro-h">{siteText.introHeading}</h2>
          <p>{siteText.introParagraph1}</p>
          <p>{siteText.introParagraph2}</p>
          <p>{siteText.introParagraph3}</p>
          <p>{siteText.introParagraph4}</p>
          <table className="retro-facts">
            <tbody>
              <tr>
                <th scope="row">{siteText.factSpace}</th>
                <td>{name}</td>
              </tr>
              <tr>
                <th scope="row">{siteText.factLead}</th>
                <td>{person}</td>
              </tr>
              <tr>
                <th scope="row">{siteText.factFrontdesk}</th>
                <td>{siteText.factFrontdeskValue}</td>
              </tr>
              <tr>
                <th scope="row">{siteText.factLocation}</th>
                <td>{location}</td>
              </tr>
            </tbody>
          </table>
        </section>

        {homeBusinesses.length > 0 ? (
          <section className="retro-news" aria-labelledby="biz-h">
            <h2 id="biz-h">{siteText.businessHeading}</h2>
            <ul>
              {homeBusinesses.map((item) => (
                <li key={item.id}>
                  <div className="retro-news-head">
                    <a
                      className="retro-news-t"
                      href={item.url}
                      target="_blank"
                      rel="noopener noreferrer"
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
                  <Link className="retro-news-t" to={postPath(post)}>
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
            <Link to="/writing">
              <strong>{siteText.allWritingMore}</strong>
            </Link>
          </p>
        </section>
      </main>

      <aside className="retro-left" aria-label={siteText.leftProjectsLabel}>
        <section className="retro-box" aria-labelledby="proj-h">
          <h2 id="proj-h">{siteText.leftProjectsHeading}</h2>
          <ul>
            {featuredProjects.map((item) => (
              <li key={item.id}>
                <Link
                  to={`/projects#${projectAnchorId(item.repo)}`}
                  title={item.description}
                >
                  {item.name}
                </Link>
              </li>
            ))}
          </ul>
          <p className="retro-more">
            <Link to="/projects">{siteText.allProjectsMore}</Link>
          </p>
        </section>

        <section className="retro-box" aria-labelledby="cat-h">
          <h2 id="cat-h">{siteText.leftCategoryHeading}</h2>
          <ul>
            {topCategories.map((cat) => (
              <li key={cat.category}>
                <Link to={`/projects#${categoryAnchorId(cat.category)}`}>
                  {cat.category}
                </Link>{' '}
                <span className="retro-count">（{cat.count}）</span>
              </li>
            ))}
          </ul>
        </section>
      </aside>

      <aside className="retro-right" aria-label={siteText.rightAsideLabel}>
        <section className="retro-box" aria-labelledby="help-h">
          <h2 id="help-h">{siteText.quickLinksHeading}</h2>
          <ul>
            <li>
              <a href="/office/chat">{siteText.quickChat}</a>
              <span className="retro-badge">{siteText.badgeNew}</span>
            </li>
            <li>
              <Link to="/about">{siteText.quickAbout}</Link>
            </li>
            <li>
              <Link to="/projects">{siteText.quickProjects}</Link>
            </li>
            <li>
              <Link to="/writing">{siteText.quickWriting}</Link>
            </li>
          </ul>
        </section>

        <section className="retro-box" aria-labelledby="notice-h">
          <h2 id="notice-h">{siteText.noticeHeading}</h2>
          <ul>
            <li>{siteText.noticeVacation}</li>
          </ul>
        </section>

        <section className="retro-box" id="contact" aria-labelledby="contact-h">
          <h2 id="contact-h">{siteText.contactHeading}</h2>
          <dl>
            <dt>{siteText.contactEmail}</dt>
            <dd>
              <a href={`mailto:${email}`}>{email}</a>
            </dd>
            <dt>{siteText.contactGithub}</dt>
            <dd>
              <a href={github}>{githubOwner}</a>
            </dd>
            <dt>{siteText.contactX}</dt>
            <dd>
              <a href={x}>{xHandle}</a>
            </dd>
            <dt>{siteText.contactWechat}</dt>
            <dd>{siteText.contactWechatValue}</dd>
          </dl>
          <p>{siteText.contactNote}</p>
        </section>

        <section className="retro-box" aria-labelledby="recent-h">
          <h2 id="recent-h">{siteText.recentHeading}</h2>
          <div className="retro-recent">
            <dl className="retro-stats">
              <div className="retro-stat">
                <dt className="retro-stat-label">{siteText.recentFollowers}</dt>
                <dd className="retro-stat-value">
                  {recent.followers ?? siteText.recentEmpty}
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
                  recent.contributionTotal,
                )}
              />
            ) : null}
          </div>
        </section>
      </aside>
    </div>
  );
}
