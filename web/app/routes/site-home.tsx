import { Link } from 'react-router';
import { RetroHeroBanner } from '#/components/site/index.ts';
import { backgroundProfile } from '#/lib/background.ts';
import { businesses } from '#/lib/businesses.ts';
import {
  catalog,
  catalogCategories,
  categoryAnchorId,
  projectAnchorId,
} from '#/lib/catalog.ts';
import { pageMeta } from '#/lib/meta.ts';
import { pageByPath } from '#/lib/pages.ts';
import { postPath, posts } from '#/lib/posts.ts';
import { xFollowers } from '#/lib/social.ts';
import config from '#config';
import { siteText } from './site-text.ts';

const page = pageByPath('/');
const featuredProjects = catalog.slice(0, 12);
const topCategories = catalogCategories(catalog).slice(0, 10);
const productNames = businesses.map((item) => item.name).join('、');
const githubOwner = config.site.github.split('/').pop() ?? 'SongZihuan';
const xHandle = xFollowers
  ? `@${xFollowers.handle}`
  : `@${config.site.x.split('/').pop() ?? 'songzihuan0630'}`;

export const meta = () =>
  pageMeta({
    title: page?.title ?? `${config.site.name} - 独立开发、开源项目与长文`,
    description: page?.description ?? '',
    path: '/',
    image: page?.ogImage,
    imageAlt: page?.ogImageAlt,
  });

export default function SiteHome() {
  const { name, person, email, github, x } = config.site;

  return (
    <div className="retro-cols">
      <main id="content" tabIndex={-1} className="retro-main">
        <h1 className="retro-sr-only">{siteText.homeSrHeading}</h1>

        <RetroHeroBanner
          heading={siteText.heroHeading}
          summary={siteText.heroSummary}
          ctaLabel={siteText.heroCta}
          ctaHref="/office"
          note={siteText.heroNote}
        />

        <section className="retro-intro" aria-labelledby="intro-h">
          <h2 id="intro-h">{siteText.introHeading}</h2>
          <p>{siteText.introParagraph1}</p>
          <p>
            {siteText.introParagraph2Prefix}
            {catalog.length}
            {siteText.introParagraph2Mid}
            {posts.length}
            {siteText.introParagraph2Suffix}
          </p>
          <p>{siteText.introParagraph3}</p>
          <table className="retro-facts">
            <caption>{siteText.factsCaption}</caption>
            <tbody>
              <tr>
                <th scope="row">{siteText.factName}</th>
                <td>{name}</td>
              </tr>
              <tr>
                <th scope="row">{siteText.factFounder}</th>
                <td>{person}</td>
              </tr>
              <tr>
                <th scope="row">{siteText.factFrontdesk}</th>
                <td>{siteText.factFrontdeskValue}</td>
              </tr>
              <tr>
                <th scope="row">{siteText.factLocation}</th>
                <td>{backgroundProfile.location}</td>
              </tr>
              <tr>
                <th scope="row">{siteText.factProjects}</th>
                <td>
                  {catalog.length}
                  {siteText.factProjectsUnit}
                </td>
              </tr>
              <tr>
                <th scope="row">{siteText.factPosts}</th>
                <td>
                  {posts.length}
                  {siteText.factPostsSuffix}
                </td>
              </tr>
              <tr>
                <th scope="row">{siteText.factLicense}</th>
                <td>{siteText.factLicenseValue}</td>
              </tr>
            </tbody>
          </table>
        </section>

        <section className="retro-news" aria-labelledby="news-h">
          <h2 id="news-h">{siteText.latestWritingHeading}</h2>
          <ul>
            {posts.map((post, index) => (
              <li key={post.slug}>
                <Link className="retro-news-t" to={postPath(post)}>
                  {post.title}
                </Link>
                {index === 0 ? (
                  <span className="retro-badge">{siteText.badgeNew}</span>
                ) : null}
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
            <Link to="/projects">
              {siteText.allProjectsPrefix}
              {catalog.length}
              {siteText.allProjectsSuffix}
            </Link>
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
            <li>
              {siteText.noticeProductsPrefix}
              {productNames}
              {siteText.noticeProductsSuffix}
            </li>
            <li>{siteText.noticeCc}</li>
            <li>{siteText.noticeCodeLicense}</li>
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
      </aside>
    </div>
  );
}
