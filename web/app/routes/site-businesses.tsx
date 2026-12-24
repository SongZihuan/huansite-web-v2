import { useLocation } from 'react-router';
import { RetroBreadcrumb } from '#/components/site/breadcrumb.tsx';
import { RetroQuickLinks } from '#/components/site/quick-links.tsx';
import { businessVisibleCopy } from '#/lib/business-copy.ts';
import { businessAnchorId, businessTagAnchorId } from '#/lib/business-utils.ts';
import { businessTagSummaries } from '#/lib/businesses.ts';
import { featuredFirst } from '#/lib/featured-order.ts';
import { localeFromPathname, siteHref } from '#/lib/locale.ts';
import {
  businessesFor,
  codehuanFor,
  localeFromRequest,
} from '#/lib/locale-data.ts';
import { staticPageMeta } from '#/lib/meta.ts';
import {
  type BreadcrumbEntry,
  breadcrumbStructuredData,
  businessesStructuredData,
} from '#/lib/structured-data.ts';
import type { Route } from './+types/site-businesses';
import { siteTextFor } from './site-copy.ts';
import { siteText } from './site-text.ts';

const crumbs: readonly BreadcrumbEntry[] = [
  { label: siteText.crumbHome, to: '/' },
  { label: siteText.crumbBusinesses, to: '/businesses' },
];

export function loader({ request }: Route.LoaderArgs) {
  const locale = localeFromRequest(request);
  const orderedBusinesses = featuredFirst(businessesFor(locale));
  return {
    businesses: orderedBusinesses.map((item) => ({
      id: item.id,
      name: item.name,
      tagline: item.tagline,
      description: item.description,
      href: item.href,
      status: item.status,
      tags: item.tags,
      ...(item.pricing ? { pricing: item.pricing } : {}),
      ...(item.note ? { note: item.note } : {}),
    })),
    tags: businessTagSummaries(orderedBusinesses),
    quickLinks: codehuanFor(locale).quickLinks,
    structuredData: [
      businessesStructuredData(orderedBusinesses, locale),
      breadcrumbStructuredData(
        locale === 'en'
          ? [
              { label: 'Home', to: '/en' },
              { label: 'Products', to: '/en/businesses' },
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

export default function SiteBusinesses({ loaderData }: Route.ComponentProps) {
  const locale = localeFromPathname(useLocation().pathname);
  const siteText = siteTextFor(locale);
  const pageCrumbs: readonly BreadcrumbEntry[] = [
    { label: siteText.crumbHome, to: siteHref('/', locale) },
    { label: siteText.crumbBusinesses, to: siteHref('/businesses', locale) },
  ];
  const { businesses: items, tags, quickLinks } = loaderData;
  const firstIdByTag = new Map(tags.map((item) => [item.tag, item.firstId]));

  return (
    <div className="retro-cols retro-cols-2 retro-wide-main">
      <main id="content" tabIndex={-1} className="retro-main">
        <RetroBreadcrumb items={pageCrumbs} />
        <h1 className="retro-pagetitle">{siteText.businessesHeading}</h1>

        <div className="retro-catbar">
          <span className="retro-catbar-label">
            {siteText.businessesTagJumpLabel}
          </span>
          <ul>
            {tags.map((item) => (
              <li key={item.tag}>
                <a href={`#${businessTagAnchorId(item.tag)}`}>{item.tag}</a>{' '}
                <span className="retro-count">（{item.count}）</span>
              </li>
            ))}
          </ul>
        </div>

        <ul className="retro-news retro-bizlist">
          {items.map((item) => {
            const copy = businessVisibleCopy(item.tagline, item.description);
            return (
              <li key={item.id} id={businessAnchorId(item.id)}>
                {item.tags.map((tag) =>
                  firstIdByTag.get(tag) === item.id ? (
                    <span
                      key={tag}
                      className="retro-cat-anchor"
                      id={businessTagAnchorId(tag)}
                    />
                  ) : null,
                )}
                <div className="retro-news-head">
                  <a
                    className="retro-news-t"
                    href={item.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    data-analytics-target={item.id}
                  >
                    {item.name}
                    <span aria-hidden="true"> ↗</span>
                    <span className="retro-sr-only">
                      {siteText.externalNewWindow}
                    </span>
                  </a>
                  <span className="retro-badge">{item.status}</span>
                </div>
                <span className="retro-news-d">{copy.lead}</span>
                {copy.detail ? <p>{copy.detail}</p> : null}
                <p className="retro-biz-tags">
                  {item.tags.join(locale === 'en' ? ', ' : '、')}
                </p>
                {item.pricing ? (
                  <p>
                    {siteText.businessesPricingPrefix}
                    {item.pricing}
                  </p>
                ) : null}
                {item.note ? (
                  <p>
                    {siteText.businessesNotePrefix}
                    {item.note}
                  </p>
                ) : null}
              </li>
            );
          })}
        </ul>
      </main>

      <aside
        className="retro-left"
        aria-label={siteText.businessesSidebarLabel}
      >
        <section className="retro-box" aria-labelledby="biz-cat-h">
          <div id="biz-cat-h" className="retro-box-title">
            {siteText.businessesTagHeading}
          </div>
          <ul>
            {tags.map((item) => (
              <li key={item.tag}>
                <a href={`#${businessTagAnchorId(item.tag)}`}>{item.tag}</a>{' '}
                <span className="retro-count">（{item.count}）</span>
              </li>
            ))}
          </ul>
        </section>
        <RetroQuickLinks
          heading={siteText.quickLinksHeading}
          links={quickLinks}
        />
      </aside>
    </div>
  );
}
