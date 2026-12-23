import { useEffect, useState } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router';
import { RetroBreadcrumb } from '#/components/site/breadcrumb.tsx';
import { RetroQuickLinks } from '#/components/site/quick-links.tsx';
import { localeFromPathname, siteHref } from '#/lib/locale.ts';
import {
  codehuanFor,
  localeFromRequest,
  sortedPostSummariesFor,
} from '#/lib/locale-data.ts';
import { staticPageMeta } from '#/lib/meta.ts';
import {
  activeWritingCategory,
  filterPostsByCategory,
  type PostCategorySummary,
  postCategorySummaries,
  postPath,
  writingCategoryPath,
} from '#/lib/post-model.ts';
import {
  type BreadcrumbEntry,
  breadcrumbStructuredData,
  writingStructuredData,
} from '#/lib/structured-data.ts';
import { categoryLabelFor } from '#/lib/ui-copy.ts';
import type { Route } from './+types/site-writing';
import { siteTextFor } from './site-copy.ts';
import { siteText } from './site-text.ts';

const crumbs: readonly BreadcrumbEntry[] = [
  { label: siteText.crumbHome, to: '/' },
  { label: siteText.crumbWriting, to: '/writing' },
];

export function loader({ request }: Route.LoaderArgs) {
  const locale = localeFromRequest(request);
  const posts = sortedPostSummariesFor(locale);
  return {
    posts,
    categories: postCategorySummaries(posts),
    quickLinks: codehuanFor(locale).quickLinks,
    structuredData: [
      writingStructuredData(posts, locale),
      breadcrumbStructuredData(
        locale === 'en'
          ? [
              { label: 'Home', to: '/en' },
              { label: 'Writing', to: '/en/writing' },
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

/** 分类目录条目：全部与各分类及篇数，当前分类用 aria-current 标记。 */
function CategoryLinks(props: {
  categories: readonly PostCategorySummary[];
  total: number;
  current: string | null;
  locale: 'zh' | 'en';
  allLabel: string;
}) {
  const entries = [
    {
      category: null,
      label: props.allLabel,
      count: props.total,
    },
    ...props.categories.map((item) => ({
      category: item.category as string | null,
      label: categoryLabelFor(props.locale, item.category),
      count: item.count,
    })),
  ];
  return (
    <ul>
      {entries.map((entry) => (
        <li key={entry.label}>
          <Link
            to={siteHref(writingCategoryPath(entry.category), props.locale)}
            aria-current={entry.category === props.current ? 'page' : undefined}
          >
            {entry.label}
          </Link>{' '}
          <span className="retro-count">
            {props.locale === 'en' ? `(${entry.count})` : `（${entry.count}）`}
          </span>
        </li>
      ))}
    </ul>
  );
}

export default function SiteWriting({ loaderData }: Route.ComponentProps) {
  const locale = localeFromPathname(useLocation().pathname);
  const siteText = siteTextFor(locale);
  const pageCrumbs: readonly BreadcrumbEntry[] = [
    { label: siteText.crumbHome, to: siteHref('/', locale) },
    { label: siteText.crumbWriting, to: siteHref('/writing', locale) },
  ];
  const { posts, categories, quickLinks } = loaderData;
  const [searchParams] = useSearchParams();
  // /writing 预渲染时没有查询参数，首次水合前保持「全部」，挂载后再应用 ?category=。
  const [hydrated, setHydrated] = useState(false);
  useEffect(() => {
    setHydrated(true);
  }, []);
  const current = activeWritingCategory(
    searchParams.get('category'),
    categories,
    hydrated,
  );
  const visible = filterPostsByCategory(posts, current);
  const showCategories = categories.length > 0;

  return (
    <div className="retro-cols retro-cols-2">
      <main id="content" tabIndex={-1} className="retro-main">
        <RetroBreadcrumb items={pageCrumbs} />
        <h1 className="retro-pagetitle">{siteText.writingHeading}</h1>

        {showCategories ? (
          <nav
            className="retro-catbar"
            aria-label={siteText.writingCategoryHeading}
          >
            <span className="retro-catbar-label">
              {siteText.writingCategoryHeading}
            </span>
            <CategoryLinks
              categories={categories}
              total={posts.length}
              current={current}
              locale={locale}
              allLabel={siteText.writingCategoryAll}
            />
          </nav>
        ) : null}

        <ol className="retro-postlist">
          {visible.map((post) => (
            <li key={post.slug}>
              <div className="retro-postlist-head">
                <Link
                  className="retro-postlist-t"
                  to={siteHref(postPath(post), locale)}
                >
                  {post.title}
                </Link>
                {locale === 'en' && post.enAvailable === false ? (
                  <span className="retro-badge">{siteText.chineseOnly}</span>
                ) : null}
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
        {showCategories ? (
          <section className="retro-box" aria-labelledby="writing-cat-h">
            <div id="writing-cat-h" className="retro-box-title">
              {siteText.writingCategoryHeading}
            </div>
            <CategoryLinks
              categories={categories}
              total={posts.length}
              current={current}
              locale={locale}
              allLabel={siteText.writingCategoryAll}
            />
          </section>
        ) : null}
        <RetroQuickLinks
          heading={siteText.quickLinksHeading}
          links={quickLinks}
        />
      </aside>
    </div>
  );
}
