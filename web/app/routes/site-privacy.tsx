import { useLocation } from 'react-router';
import { RetroBreadcrumb } from '#/components/site/breadcrumb.tsx';
import { RetroQuickLinks } from '#/components/site/quick-links.tsx';
import { formatChineseDate } from '#/lib/date.ts';
import { localeFromPathname, siteHref } from '#/lib/locale.ts';
import { codehuanFor, identityFor } from '#/lib/locale-data.ts';
import { staticPageMeta } from '#/lib/meta.ts';
import { privacy } from '#/lib/privacy.ts';
import {
  type BreadcrumbEntry,
  breadcrumbStructuredData,
  webPageStructuredData,
} from '#/lib/structured-data.ts';
import type { Route } from './+types/site-privacy';
import { siteTextFor } from './site-copy.ts';
import { siteText } from './site-text.ts';

const crumbs: readonly BreadcrumbEntry[] = [
  { label: siteText.crumbHome, to: '/' },
  { label: siteText.crumbPrivacy, to: '/privacy' },
];

export function meta({ location }: Route.MetaArgs) {
  const english = localeFromPathname(location.pathname) === 'en';
  return staticPageMeta(location.pathname, {
    structuredData: [
      webPageStructuredData('/privacy', english ? 'en' : 'zh'),
      breadcrumbStructuredData(
        english
          ? [
              { label: 'Home', to: '/en' },
              { label: 'Privacy Policy', to: '/en/privacy' },
            ]
          : crumbs,
      ),
    ],
  });
}

export default function SitePrivacy() {
  const locale = localeFromPathname(useLocation().pathname);
  const siteText = siteTextFor(locale);
  const { email } = identityFor(locale);
  const codehuan = codehuanFor(locale);
  const pageCrumbs: readonly BreadcrumbEntry[] = [
    { label: siteText.crumbHome, to: siteHref('/', locale) },
    { label: siteText.crumbPrivacy, to: siteHref('/privacy', locale) },
  ];
  const updatedDisplay =
    locale === 'en' ? privacy.updatedAt : formatChineseDate(privacy.updatedAt);

  return (
    <div className="retro-cols retro-cols-2">
      <main id="content" tabIndex={-1} className="retro-main">
        <RetroBreadcrumb items={pageCrumbs} />
        <h1 className="retro-pagetitle">
          {locale === 'en' ? siteText.crumbPrivacy : privacy.heading}
        </h1>
        {updatedDisplay ? (
          <p className="retro-artmeta">
            <time dateTime={privacy.updatedAt}>
              {locale === 'en'
                ? siteText.privacyUpdatedPrefix
                : privacy.updatedPrefix}
              {updatedDisplay}
            </time>
          </p>
        ) : null}

        <section
          className="retro-sec"
          id="analytics"
          aria-labelledby="analytics-h"
        >
          <h2 id="analytics-h">{privacy.analytics.heading}</h2>
          <p>{privacy.analytics.body}</p>
        </section>

        <section className="retro-sec" id="collect" aria-labelledby="collect-h">
          <h2 id="collect-h">{privacy.collect.heading}</h2>
          <ul className="retro-bul">
            {privacy.collect.items.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
          <p>{privacy.collect.note}</p>
        </section>

        <section className="retro-sec" id="posthog" aria-labelledby="posthog-h">
          <h2 id="posthog-h">{privacy.posthog.heading}</h2>
          <ul className="retro-bul">
            {privacy.posthog.items.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
          <p>{privacy.posthog.note}</p>
        </section>

        <section className="retro-sec" id="purpose" aria-labelledby="purpose-h">
          <h2 id="purpose-h">{privacy.purpose.heading}</h2>
          <p>{privacy.purpose.body}</p>
        </section>

        <section className="retro-sec" id="optout" aria-labelledby="optout-h">
          <h2 id="optout-h">{privacy.optOut.heading}</h2>
          <ul className="retro-bul">
            <li>{privacy.optOut.cookieItem}</li>
            <li>
              {privacy.optOut.pluginPrefix}
              <a href={privacy.optOut.pluginUrl} rel="noopener noreferrer">
                {privacy.optOut.pluginLink}
              </a>
            </li>
          </ul>
        </section>

        <section className="retro-sec" id="contact" aria-labelledby="contact-h">
          <h2 id="contact-h">{privacy.contact.heading}</h2>
          <p>
            {privacy.contact.beforeEmail}
            <a href={`mailto:${email}`}>{email}</a>
            {privacy.contact.afterEmail}
          </p>
        </section>
      </main>

      <aside className="retro-left" aria-label={siteText.aboutTocLabel}>
        <section className="retro-box" aria-labelledby="toc-h">
          <div id="toc-h" className="retro-box-title">
            {siteText.aboutTocHeading}
          </div>
          <ul>
            <li>
              <a href="#analytics">{privacy.analytics.heading}</a>
            </li>
            <li>
              <a href="#collect">{privacy.collect.heading}</a>
            </li>
            <li>
              <a href="#posthog">{privacy.posthog.heading}</a>
            </li>
            <li>
              <a href="#purpose">{privacy.purpose.heading}</a>
            </li>
            <li>
              <a href="#optout">{privacy.optOut.heading}</a>
            </li>
            <li>
              <a href="#contact">{privacy.contact.heading}</a>
            </li>
          </ul>
        </section>
        <RetroQuickLinks
          heading={siteText.quickLinksHeading}
          links={codehuan.quickLinks}
        />
      </aside>
    </div>
  );
}
