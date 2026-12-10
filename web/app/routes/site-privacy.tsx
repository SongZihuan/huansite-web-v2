import { Link } from 'react-router';
import { RetroBreadcrumb } from '#/components/site/breadcrumb.tsx';
import { formatChineseDate } from '#/lib/date.ts';
import { staticPageMeta } from '#/lib/meta.ts';
import {
  type BreadcrumbEntry,
  breadcrumbStructuredData,
  webPageStructuredData,
} from '#/lib/structured-data.ts';
import config from '#config';
import { siteText } from './site-text.ts';

const crumbs: readonly BreadcrumbEntry[] = [
  { label: siteText.crumbHome, to: '/' },
  { label: siteText.crumbPrivacy, to: '/privacy' },
];

export function meta() {
  return staticPageMeta('/privacy', {
    structuredData: [
      webPageStructuredData('/privacy'),
      breadcrumbStructuredData(crumbs),
    ],
  });
}

export default function SitePrivacy() {
  const { email } = config.site;
  const updatedDisplay = formatChineseDate(siteText.privacyUpdatedAt);

  return (
    <div className="retro-cols retro-cols-2">
      <main id="content" tabIndex={-1} className="retro-main">
        <RetroBreadcrumb items={crumbs} />
        <h1 className="retro-pagetitle">{siteText.privacyHeading}</h1>
        {updatedDisplay ? (
          <p className="retro-artmeta">
            <time dateTime={siteText.privacyUpdatedAt}>
              {siteText.privacyUpdatedPrefix}
              {updatedDisplay}
            </time>
          </p>
        ) : null}

        <section
          className="retro-sec"
          id="analytics"
          aria-labelledby="analytics-h"
        >
          <h2 id="analytics-h">{siteText.privacyAnalyticsHeading}</h2>
          <p>{siteText.privacyAnalyticsBody}</p>
        </section>

        <section className="retro-sec" id="collect" aria-labelledby="collect-h">
          <h2 id="collect-h">{siteText.privacyCollectHeading}</h2>
          <ul className="retro-bul">
            {siteText.privacyCollectItems.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
          <p>{siteText.privacyCollectCookieNote}</p>
        </section>

        <section className="retro-sec" id="posthog" aria-labelledby="posthog-h">
          <h2 id="posthog-h">{siteText.privacyPostHogHeading}</h2>
          <ul className="retro-bul">
            {siteText.privacyPostHogItems.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
          <p>{siteText.privacyPostHogNote}</p>
        </section>

        <section className="retro-sec" id="purpose" aria-labelledby="purpose-h">
          <h2 id="purpose-h">{siteText.privacyPurposeHeading}</h2>
          <p>{siteText.privacyPurposeBody}</p>
        </section>

        <section className="retro-sec" id="optout" aria-labelledby="optout-h">
          <h2 id="optout-h">{siteText.privacyOptOutHeading}</h2>
          <ul className="retro-bul">
            <li>{siteText.privacyOptOutCookieItem}</li>
            <li>
              {siteText.privacyOptOutPluginPrefix}
              <a
                href={siteText.privacyOptOutPluginUrl}
                rel="noopener noreferrer"
              >
                {siteText.privacyOptOutPluginLink}
              </a>
            </li>
          </ul>
        </section>

        <section className="retro-sec" id="contact" aria-labelledby="contact-h">
          <h2 id="contact-h">{siteText.privacyContactHeading}</h2>
          <p>
            {siteText.privacyContactBeforeEmail}
            <a href={`mailto:${email}`}>{email}</a>
            {siteText.privacyContactAfterEmail}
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
              <a href="#analytics">{siteText.privacyAnalyticsHeading}</a>
            </li>
            <li>
              <a href="#collect">{siteText.privacyCollectHeading}</a>
            </li>
            <li>
              <a href="#posthog">{siteText.privacyPostHogHeading}</a>
            </li>
            <li>
              <a href="#purpose">{siteText.privacyPurposeHeading}</a>
            </li>
            <li>
              <a href="#optout">{siteText.privacyOptOutHeading}</a>
            </li>
            <li>
              <a href="#contact">{siteText.privacyContactHeading}</a>
            </li>
          </ul>
        </section>
        <section className="retro-box" aria-labelledby="site-h">
          <div id="site-h" className="retro-box-title">
            {siteText.aboutSiteLinksHeading}
          </div>
          <ul>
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
              <a href="/office">{siteText.siteLinkOffice}</a>
            </li>
          </ul>
        </section>
      </aside>
    </div>
  );
}
