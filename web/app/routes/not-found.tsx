import { Link, useLocation } from 'react-router';
import { RetroBreadcrumb } from '#/components/site/breadcrumb.tsx';
import { RetroSiteShell } from '#/components/site/site-shell.tsx';
import { pageMeta } from '#/lib/meta.ts';
import { siteIdentity } from '#/lib/site-identity.ts';
import { siteText } from './site-text.ts';

export const meta = () =>
  pageMeta({
    title: `404 ${siteText.notFoundTitle} - ${siteIdentity.name}`,
    description: siteText.notFoundSummary,
    path: '/404',
    index: false,
  });

export default function NotFound() {
  const location = useLocation();
  const pathname =
    location.pathname.length > 1
      ? location.pathname.replace(/\/+$/, '')
      : location.pathname;
  return (
    <RetroSiteShell
      currentPath={pathname}
      currentHref={`${pathname}${location.search}${location.hash}`}
    >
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
              <Link to="/projects">{siteText.siteLinkProjects}</Link>
            </li>
            <li>
              <Link to="/writing">{siteText.writingHeading}</Link>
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
