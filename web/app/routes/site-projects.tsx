import { useLocation } from 'react-router';
import { RetroBreadcrumb } from '#/components/site/breadcrumb.tsx';
import { RetroProjectTable } from '#/components/site/project-table.tsx';
import { RetroQuickLinks } from '#/components/site/quick-links.tsx';
import { catalogCategories } from '#/lib/catalog.ts';
import { categoryAnchorId } from '#/lib/catalog-utils.ts';
import { featuredFirst } from '#/lib/featured-order.ts';
import { localeFromPathname, siteHref } from '#/lib/locale.ts';
import {
  catalogFor,
  codehuanFor,
  identityFor,
  localeFromRequest,
} from '#/lib/locale-data.ts';
import { staticPageMeta } from '#/lib/meta.ts';
import {
  type BreadcrumbEntry,
  breadcrumbStructuredData,
  projectsStructuredData,
} from '#/lib/structured-data.ts';
import type { Route } from './+types/site-projects';
import { siteTextFor } from './site-copy.ts';
import { siteText } from './site-text.ts';

const crumbs: readonly BreadcrumbEntry[] = [
  { label: siteText.crumbHome, to: '/' },
  { label: siteText.crumbProjects, to: '/projects' },
];

export function loader({ request }: Route.LoaderArgs) {
  const locale = localeFromRequest(request);
  const items = featuredFirst(catalogFor(locale));
  const identity = identityFor(locale);
  return {
    catalog: items,
    categories: catalogCategories(items),
    quickLinks: codehuanFor(locale).quickLinks,
    github: identity.github,
    githubOwner: identity.githubOwner,
    structuredData: [
      projectsStructuredData(items, locale),
      breadcrumbStructuredData(
        locale === 'en'
          ? [
              { label: 'Home', to: '/en' },
              { label: 'Projects', to: '/en/projects' },
            ]
          : crumbs,
      ),
    ],
  };
}

export function meta({ loaderData, location }: Route.MetaArgs) {
  return staticPageMeta(location.pathname, {
    structuredData: loaderData?.structuredData,
  });
}

export default function SiteProjects({ loaderData }: Route.ComponentProps) {
  const locale = localeFromPathname(useLocation().pathname);
  const siteText = siteTextFor(locale);
  const pageCrumbs: readonly BreadcrumbEntry[] = [
    { label: siteText.crumbHome, to: siteHref('/', locale) },
    { label: siteText.crumbProjects, to: siteHref('/projects', locale) },
  ];
  const {
    catalog: items,
    categories,
    quickLinks,
    github,
    githubOwner,
  } = loaderData;

  return (
    <div className="retro-cols retro-cols-2 retro-wide-main">
      <main id="content" tabIndex={-1} className="retro-main">
        <RetroBreadcrumb items={pageCrumbs} />
        <h1 className="retro-pagetitle">{siteText.projectsHeading}</h1>

        <RetroProjectTable
          items={items}
          categories={categories}
          caption={siteText.projectsCaption}
          locale={locale}
        />
      </main>

      <aside className="retro-left" aria-label={siteText.projectsSidebarLabel}>
        <section className="retro-box" aria-labelledby="cat-h">
          <div id="cat-h" className="retro-box-title">
            {siteText.projectsCategoryHeading}
          </div>
          <ul>
            {categories.map((cat) => (
              <li key={cat.category}>
                <a href={`#${categoryAnchorId(cat.category)}`}>
                  {cat.category}
                </a>{' '}
                <span className="retro-count">（{cat.count}）</span>
              </li>
            ))}
          </ul>
        </section>
        <section className="retro-box" aria-labelledby="gh-h">
          <div id="gh-h" className="retro-box-title">
            {siteText.projectsGithubHeading}
          </div>
          <p>
            {siteText.projectsGithubAll}
            <a href={github}>{githubOwner}</a>
          </p>
        </section>
        <RetroQuickLinks
          heading={siteText.quickLinksHeading}
          links={quickLinks}
        />
      </aside>
    </div>
  );
}
