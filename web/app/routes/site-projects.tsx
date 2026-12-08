import { RetroBreadcrumb, RetroProjectTable } from '#/components/site/index.ts';
import { catalog, catalogCategories, categoryAnchorId } from '#/lib/catalog.ts';
import { pageMeta } from '#/lib/meta.ts';
import { pageByPath } from '#/lib/pages.ts';
import { projectsStructuredData } from '#/lib/structured-data.ts';
import config from '#config';
import { siteText } from './site-text.ts';

const page = pageByPath('/projects');
const categories = catalogCategories(catalog);
const githubOwner = config.site.github.split('/').pop() ?? 'SongZihuan';

export const meta = () =>
  pageMeta({
    title: page?.title ?? `${siteText.projectsHeading} - ${config.site.name}`,
    description: page?.description ?? '',
    path: '/projects',
    image: page?.ogImage,
    imageAlt: page?.ogImageAlt,
    structuredData: projectsStructuredData(catalog),
  });

export default function SiteProjects() {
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
        <p className="retro-lead">
          {siteText.projectsLeadPrefix}
          {catalog.length}
          {siteText.projectsLeadSuffix}
        </p>

        <RetroProjectTable
          items={catalog}
          categories={categories}
          captionPrefix={siteText.projectsCaptionPrefix}
          footnote={siteText.projectsFootnote}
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
