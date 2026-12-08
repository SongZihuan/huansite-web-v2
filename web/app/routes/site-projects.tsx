import { RetroBreadcrumb } from '#/components/site/breadcrumb.tsx';
import { RetroProjectTable } from '#/components/site/project-table.tsx';
import { catalog, catalogCategories } from '#/lib/catalog.ts';
import { categoryAnchorId } from '#/lib/catalog-utils.ts';
import { pageMeta } from '#/lib/meta.ts';
import { staticPageByPath } from '#/lib/site-meta.ts';
import { projectsStructuredData } from '#/lib/structured-data.ts';
import config from '#config';
import type { Route } from './+types/site-projects';
import { siteText } from './site-text.ts';

const page = staticPageByPath('/projects');
const githubOwner = config.site.github.split('/').pop() ?? 'SongZihuan';

export function loader() {
  return {
    catalog,
    categories: catalogCategories(catalog),
    structuredData: projectsStructuredData(catalog),
  };
}

export function meta({ loaderData }: Route.MetaArgs) {
  return pageMeta({
    title: page?.title ?? `${siteText.projectsHeading} - ${config.site.name}`,
    description: page?.description ?? '',
    path: '/projects',
    image: page?.ogImage,
    imageAlt: page?.ogImageAlt,
    structuredData: loaderData?.structuredData,
  });
}

export default function SiteProjects({ loaderData }: Route.ComponentProps) {
  const { catalog: items, categories } = loaderData;

  return (
    <div className="retro-cols retro-cols-2 retro-wide-main">
      <main id="content" tabIndex={-1} className="retro-main">
        <RetroBreadcrumb
          items={[
            { label: siteText.crumbHome, to: '/' },
            { label: siteText.crumbProjects },
          ]}
        />
        <h1 className="retro-pagetitle">{siteText.projectsHeading}</h1>

        <RetroProjectTable
          items={items}
          categories={categories}
          caption={siteText.projectsCaption}
        />
      </main>

      <aside className="retro-left" aria-label={siteText.projectsSidebarLabel}>
        <section className="retro-box" aria-labelledby="cat-h">
          <h2 id="cat-h">{siteText.projectsCategoryHeading}</h2>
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
          <h2 id="gh-h">{siteText.projectsGithubHeading}</h2>
          <p>
            {siteText.projectsGithubAll}
            <a href={config.site.github}>{githubOwner}</a>
          </p>
        </section>
      </aside>
    </div>
  );
}
