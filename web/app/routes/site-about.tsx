import { Link } from 'react-router';
import { RetroBreadcrumb } from '#/components/site/breadcrumb.tsx';
import { backgroundProfile } from '#/lib/background.ts';
import { staticPageMeta } from '#/lib/meta.ts';
import { xFollowers } from '#/lib/social.ts';
import {
  aboutStructuredData,
  type BreadcrumbEntry,
  breadcrumbStructuredData,
} from '#/lib/structured-data.ts';
import config from '#config';
import type { Route } from './+types/site-about';
import { siteText } from './site-text.ts';

const crumbs: readonly BreadcrumbEntry[] = [
  { label: siteText.crumbHome, to: '/' },
  { label: siteText.crumbAbout, to: '/about' },
];
const githubOwner = config.site.github.split('/').pop() ?? 'SongZihuan';
const xHandle = xFollowers
  ? `@${xFollowers.handle}`
  : `@${config.site.x.split('/').pop() ?? 'songzihuan0630'}`;

const FEATURED_VALUES = new Set([
  '优雅胜于优化。',
  '不完美的代码也值得分享。',
  '允许带着不完善先上线。',
  '先弄懂再评价。',
]);

export function loader() {
  return {
    timeline: backgroundProfile.timeline,
    displayedValues: backgroundProfile.values.filter((item) =>
      FEATURED_VALUES.has(item.title),
    ),
    structuredData: [aboutStructuredData(), breadcrumbStructuredData(crumbs)],
  };
}

export function meta({ loaderData }: Route.MetaArgs) {
  return staticPageMeta('/about', {
    structuredData: loaderData?.structuredData,
  });
}

export default function SiteAbout({ loaderData }: Route.ComponentProps) {
  const { email, github, x } = config.site;
  const { timeline, displayedValues } = loaderData;

  return (
    <div className="retro-cols retro-cols-2">
      <main id="content" tabIndex={-1} className="retro-main">
        <RetroBreadcrumb items={crumbs} />
        <h1 className="retro-pagetitle">{siteText.aboutHeading}</h1>

        <section className="retro-sec" id="who" aria-labelledby="who-h">
          <h2 id="who-h">{siteText.aboutWhoHeading}</h2>
          <p>{siteText.aboutWhoBody}</p>
        </section>

        <section className="retro-sec" id="does" aria-labelledby="does-h">
          <h2 id="does-h">{siteText.aboutDoesHeading}</h2>
          <p>{siteText.aboutDoesP1}</p>
          <p>{siteText.aboutDoesP2}</p>
          <p>{siteText.aboutDoesP3}</p>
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
                <dd>{item.detail}</dd>
              </div>
            ))}
          </dl>
        </section>

        <section className="retro-sec" id="values" aria-labelledby="values-h">
          <h2 id="values-h">{siteText.aboutValuesHeading}</h2>
          <ul className="retro-bul">
            {displayedValues.map((item) => (
              <li key={item.title}>
                <strong>{item.title}</strong>
                {item.detail}
              </li>
            ))}
          </ul>
        </section>

        <section className="retro-sec" id="xiaoma" aria-labelledby="xiaoma-h">
          <h2 id="xiaoma-h">{siteText.aboutXiaomaHeading}</h2>
          <p>{siteText.aboutXiaomaP1}</p>
          <p>
            {siteText.aboutXiaomaBeforeLink}
            <a href="/office">{siteText.aboutXiaomaLink}</a>
            {siteText.aboutXiaomaAfterLink}
          </p>
        </section>

        <section className="retro-sec" id="contact" aria-labelledby="contact-h">
          <h2 id="contact-h">{siteText.contactHeading}</h2>
          <table className="retro-facts">
            <caption className="retro-sr-only">
              {siteText.contactHeading}
            </caption>
            <tbody>
              <tr>
                <th scope="row">{siteText.contactEmail}</th>
                <td>
                  <a href={`mailto:${email}`}>{email}</a>
                </td>
              </tr>
              <tr>
                <th scope="row">{siteText.contactGithub}</th>
                <td>
                  <a href={github}>github.com/{githubOwner}</a>
                </td>
              </tr>
              <tr>
                <th scope="row">{siteText.contactX}</th>
                <td>
                  <a href={x}>{xHandle}</a>
                </td>
              </tr>
              <tr>
                <th scope="row">{siteText.contactWechat}</th>
                <td>{siteText.contactWechatValue}</td>
              </tr>
            </tbody>
          </table>
          <p>{siteText.contactNote}</p>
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
              <a href="#contact">{siteText.contactHeading}</a>
            </li>
          </ul>
        </section>
        <section className="retro-box" aria-labelledby="site-h">
          <div id="site-h" className="retro-box-title">
            {siteText.aboutSiteLinksHeading}
          </div>
          <ul>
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
