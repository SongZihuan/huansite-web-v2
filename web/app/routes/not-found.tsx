import { Link } from 'react-router';
import { RetroBreadcrumb, RetroSiteShell } from '#/components/site/index.ts';
import { catalog } from '#/lib/catalog.ts';
import { pageMeta } from '#/lib/meta.ts';
import { posts } from '#/lib/posts.ts';
import config from '#config';
import { siteText } from './site-text.ts';

export const meta = () =>
  pageMeta({
    title: `404 ${siteText.notFoundTitle} - ${config.site.name}`,
    description: siteText.notFoundSummary,
    path: '/404',
    index: false,
  });

export default function NotFound() {
  return (
    <RetroSiteShell currentPath="/404">
      <main id="content" tabIndex={-1} className="retro-main retro-notfound">
        <RetroBreadcrumb
          items={[
            { label: siteText.crumbHome, to: '/' },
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
              <Link to="/">{siteText.notFoundHome}</Link>
            </li>
            <li>
              <Link to="/about">{siteText.aboutHeading}</Link>
            </li>
            <li>
              <Link to="/projects">
                {siteText.projectsHeading}（{catalog.length} 个）
              </Link>
            </li>
            <li>
              <Link to="/writing">
                {siteText.writingHeading}（{posts.length} 篇）
              </Link>
            </li>
            <li>
              <a href="/office">{siteText.notFoundOffice}</a>
            </li>
          </ul>
        </div>
      </main>
    </RetroSiteShell>
  );
}
