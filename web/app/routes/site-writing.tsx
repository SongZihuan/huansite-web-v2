import { Link } from 'react-router';
import { RetroBreadcrumb } from '#/components/site/index.ts';
import { catalog } from '#/lib/catalog.ts';
import { pageMeta } from '#/lib/meta.ts';
import { pageByPath } from '#/lib/pages.ts';
import { postPath, posts } from '#/lib/posts.ts';
import config from '#config';
import { siteText } from './site-text.ts';

const page = pageByPath('/writing');

export const meta = () =>
  pageMeta({
    title: page?.title ?? `${siteText.writingHeading} - ${config.site.name}`,
    description: page?.description ?? '',
    path: '/writing',
    image: page?.ogImage,
    imageAlt: page?.ogImageAlt,
  });

export default function SiteWriting() {
  return (
    <div className="retro-cols retro-cols-2">
      <main id="content" tabIndex={-1} className="retro-main">
        <RetroBreadcrumb
          items={[
            { label: siteText.crumbHome, to: '/' },
            { label: siteText.crumbWriting },
          ]}
        />
        <h1 className="retro-pagetitle">{siteText.writingHeading}</h1>
        <p className="retro-lead">
          {siteText.writingLeadPrefix}
          {posts.length}
          {siteText.writingLeadSuffix}
        </p>

        <ol className="retro-postlist">
          {posts.map((post) => (
            <li key={post.slug}>
              <Link className="retro-postlist-t" to={postPath(post)}>
                {post.title}
              </Link>
              <span className="retro-postlist-d">{post.description}</span>
            </li>
          ))}
        </ol>
      </main>

      <aside className="retro-left" aria-label={siteText.writingSidebarLabel}>
        <section className="retro-box" aria-labelledby="site-h">
          <h2 id="site-h">{siteText.aboutSiteLinksHeading}</h2>
          <ul>
            <li>
              <Link to="/about">{siteText.aboutHeading}</Link>
            </li>
            <li>
              <Link to="/projects">
                {siteText.projectsHeading}（{catalog.length} 个）
              </Link>
            </li>
            <li>
              <a href="/office">{siteText.notFoundOffice}</a>
            </li>
          </ul>
        </section>
        <section className="retro-box" aria-labelledby="lic-h">
          <h2 id="lic-h">{siteText.writingLicenseHeading}</h2>
          <p>{siteText.writingLicenseBody}</p>
        </section>
      </aside>
    </div>
  );
}
