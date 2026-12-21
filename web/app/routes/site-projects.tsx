import { RetroBreadcrumb } from '#/components/site/breadcrumb.tsx';
import { RetroProjectTable } from '#/components/site/project-table.tsx';
import { RetroQuickLinks } from '#/components/site/quick-links.tsx';
import { catalog, catalogCategories } from '#/lib/catalog.ts';
import { categoryAnchorId } from '#/lib/catalog-utils.ts';
import { codehuan } from '#/lib/codehuan.ts';
import { featuredFirst } from '#/lib/featured-order.ts';
import { staticPageMeta } from '#/lib/meta.ts';
import { siteIdentity } from '#/lib/site-identity.ts';
import {
  type BreadcrumbEntry,
  breadcrumbStructuredData,
  projectsStructuredData,
} from '#/lib/structured-data.ts';
import type { Route } from './+types/site-projects';
import { siteText } from './site-text.ts';

const crumbs: readonly BreadcrumbEntry[] = [
  { label: siteText.crumbHome, to: '/' },
  { label: siteText.crumbProjects, to: '/projects' },
];
const githubOwner = siteIdentity.githubOwner;

export function loader() {
  const items = featuredFirst(catalog);
  return {
    catalog: items,
    categories: catalogCategories(items),
    quickLinks: codehuan.quickLinks,
    structuredData: [
      projectsStructuredData(catalog),
      breadcrumbStructuredData(crumbs),
    ],
  };
}

export function meta({ loaderData }: Route.MetaArgs) {
  return staticPageMeta('/projects', {
    structuredData: loaderData?.structuredData,
  });
}

export default function SiteProjects({ loaderData }: Route.ComponentProps) {
  const { catalog: items, categories, quickLinks } = loaderData;

  return (
    <div className="retro-cols retro-cols-2 retro-wide-main">
      <main id="content" tabIndex={-1} className="retro-main">
        <RetroBreadcrumb items={crumbs} />
        <h1 className="retro-pagetitle">{siteText.projectsHeading}</h1>

        <RetroProjectTable
          items={items}
          categories={categories}
          caption={siteText.projectsCaption}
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
            <a href={siteIdentity.github}>{githubOwner}</a>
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
