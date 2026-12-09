import { Link } from 'react-router';
import { RetroBreadcrumb } from '#/components/site/breadcrumb.tsx';
import { pageMeta } from '#/lib/meta.ts';
import { postPath } from '#/lib/post-model.ts';
import { sortedPostSummaries } from '#/lib/posts.ts';
import { staticPageByPath } from '#/lib/site-meta.ts';
import { writingStructuredData } from '#/lib/structured-data.ts';
import config from '#config';
import type { Route } from './+types/site-writing';
import { siteText } from './site-text.ts';

const page = staticPageByPath('/writing');

export function loader() {
  return {
    posts: sortedPostSummaries,
    structuredData: writingStructuredData(sortedPostSummaries),
  };
}

export function meta({ loaderData }: Route.MetaArgs) {
  return pageMeta({
    title: page?.title ?? `${siteText.writingHeading} - ${config.site.name}`,
    description: page?.description ?? '',
    path: '/writing',
    image: page?.ogImage,
    imageAlt: page?.ogImageAlt,
    structuredData: loaderData?.structuredData,
  });
}

export default function SiteWriting({ loaderData }: Route.ComponentProps) {
  const { posts } = loaderData;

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

        <ol className="retro-postlist">
          {posts.map((post) => (
            <li key={post.slug}>
              <div className="retro-postlist-head">
                <Link className="retro-postlist-t" to={postPath(post)}>
                  {post.title}
                </Link>
                {post.publishedAt ? (
                  <time
                    className="retro-postlist-date"
                    dateTime={post.publishedAt}
                  >
                    {post.publishedAt}
                  </time>
                ) : null}
              </div>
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
              <Link to="/projects">{siteText.siteLinkProjects}</Link>
            </li>
            <li>
              <a href="/office">{siteText.siteLinkOffice}</a>
            </li>
          </ul>
        </section>
      </aside>
    </div>
  );
}
