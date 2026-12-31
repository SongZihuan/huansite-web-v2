import { useLocation } from 'react-router';
import { RetroBreadcrumb } from '#/components/site/breadcrumb.tsx';
import { RetroQuickLinks } from '#/components/site/quick-links.tsx';
import { RetroSiteLink } from '#/components/site/site-link.tsx';
import { localeFromPathname, siteHref } from '#/lib/locale.ts';
import {
  codehuanFor,
  localeFromRequest,
  profileFor,
} from '#/lib/locale-data.ts';
import { staticPageMeta } from '#/lib/meta.ts';
import { splitParagraphs } from '#/lib/paragraphs.ts';
import {
  displayValueTitle,
  shouldShowValueDetail,
} from '#/lib/profile-values.ts';
import {
  aboutStructuredData,
  type BreadcrumbEntry,
  breadcrumbStructuredData,
} from '#/lib/structured-data.ts';
import type { Route } from './+types/site-about';
import { siteTextFor } from './site-copy.ts';
import { siteText } from './site-text.ts';

const crumbs: readonly BreadcrumbEntry[] = [
  { label: siteText.crumbHome, to: '/' },
  { label: siteText.crumbAbout, to: '/about' },
];

export function loader({ request }: Route.LoaderArgs) {
  const locale = localeFromRequest(request);
  const profile = profileFor(locale);
  const codehuan = codehuanFor(locale);
  return {
    introParagraphs: splitParagraphs(profile.bio.intro),
    focusParagraphs: splitParagraphs(profile.bio.focus),
    timeline: profile.timeline,
    values: profile.values,
    licensing: codehuan.licensing,
    receptionistIntro: codehuan.receptionist.intro,
    contacts: codehuan.contacts,
    quickLinks: codehuan.quickLinks,
    structuredData: [
      aboutStructuredData(locale),
      breadcrumbStructuredData(
        locale === 'en'
          ? [
              { label: 'Home', to: '/en' },
              { label: 'About', to: '/en/about' },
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

export default function SiteAbout({ loaderData }: Route.ComponentProps) {
  const locale = localeFromPathname(useLocation().pathname);
  const siteText = siteTextFor(locale);
  const pageCrumbs: readonly BreadcrumbEntry[] = [
    { label: siteText.crumbHome, to: siteHref('/', locale) },
    { label: siteText.crumbAbout, to: siteHref('/about', locale) },
  ];
  const {
    introParagraphs,
    focusParagraphs,
    timeline,
    values,
    licensing,
    receptionistIntro,
    contacts,
    quickLinks,
  } = loaderData;

  return (
    <div className="retro-cols retro-cols-2">
      <main id="content" tabIndex={-1} className="retro-main">
        <RetroBreadcrumb items={pageCrumbs} />
        <h1 className="retro-pagetitle">{siteText.aboutHeading}</h1>

        <section className="retro-sec" id="who" aria-labelledby="who-h">
          <h2 id="who-h">{siteText.aboutWhoHeading}</h2>
          {introParagraphs.map((paragraph) => (
            <p key={paragraph}>{paragraph}</p>
          ))}
        </section>

        <section className="retro-sec" id="does" aria-labelledby="does-h">
          <h2 id="does-h">{siteText.aboutDoesHeading}</h2>
          {focusParagraphs.map((paragraph) => (
            <p key={paragraph}>{paragraph}</p>
          ))}
        </section>

        <section
          className="retro-sec"
          id="timeline"
          aria-labelledby="timeline-h"
        >
          <h2 id="timeline-h">{siteText.aboutTimelineHeading}</h2>
          <dl className="retro-timeline">
            {timeline.map((item) => (
              <div key={item.period} className="retro-timeline-row">
                <dt>{item.period}</dt>
                <dd>{item.summary}</dd>
              </div>
            ))}
          </dl>
        </section>

        <section className="retro-sec" id="values" aria-labelledby="values-h">
          <h2 id="values-h">{siteText.aboutValuesHeading}</h2>
          <ul className="retro-bul">
            {values.map((item) => (
              <li key={item.title}>
                <strong>{displayValueTitle(item.title, locale)}</strong>
                {shouldShowValueDetail(item.title, item.detail)
                  ? item.detail
                  : null}
              </li>
            ))}
          </ul>
        </section>

        <section className="retro-sec" id="xiaoma" aria-labelledby="xiaoma-h">
          <h2 id="xiaoma-h">{siteText.aboutXiaomaHeading}</h2>
          <p>{receptionistIntro}</p>
          <p>
            {siteText.aboutXiaomaBeforeLink}
            <a href={siteHref('/office', locale)}>{siteText.aboutXiaomaLink}</a>
            {siteText.aboutXiaomaAfterLink}
          </p>
        </section>

        <section
          className="retro-sec"
          id="licensing"
          aria-labelledby="licensing-h"
        >
          <h2 id="licensing-h">{siteText.aboutLicensingHeading}</h2>
          <p>
            {siteText.aboutLicensingArticles}
            {licensing.articles}
          </p>
          <p>
            {siteText.aboutLicensingCode}
            {licensing.code}
          </p>
        </section>

        <section className="retro-sec" id="contact" aria-labelledby="contact-h">
          <h2 id="contact-h">{siteText.contactHeading}</h2>
          <table className="retro-facts">
            <caption className="retro-sr-only">
              {siteText.contactHeading}
            </caption>
            <tbody>
              {contacts.items.map((item) => (
                <tr key={item.name}>
                  <th scope="row">{item.name}</th>
                  <td>
                    {item.link ? (
                      <RetroSiteLink href={item.link}>
                        {item.value}
                      </RetroSiteLink>
                    ) : (
                      item.value
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <p>{contacts.tips}</p>
        </section>
      </main>

      <aside className="retro-left" aria-label={siteText.aboutTocLabel}>
        <section className="retro-box" aria-labelledby="toc-h">
          <div id="toc-h" className="retro-box-title">
            {siteText.aboutTocHeading}
          </div>
          <ul>
            <li>
              <a href="#who">{siteText.aboutWhoTocLabel}</a>
            </li>
            <li>
              <a href="#does">{siteText.aboutDoesHeading}</a>
            </li>
            <li>
              <a href="#timeline">{siteText.aboutTimelineHeading}</a>
            </li>
            <li>
              <a href="#values">{siteText.aboutValuesHeading}</a>
            </li>
            <li>
              <a href="#xiaoma">{siteText.aboutXiaomaHeading}</a>
            </li>
            <li>
              <a href="#licensing">{siteText.aboutLicensingHeading}</a>
            </li>
            <li>
              <a href="#contact">{siteText.contactHeading}</a>
            </li>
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
