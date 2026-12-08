import { Link } from 'react-router';
import { RetroBreadcrumb } from '#/components/site/index.ts';
import { backgroundProfile } from '#/lib/background.ts';
import { businesses } from '#/lib/businesses.ts';
import { catalog } from '#/lib/catalog.ts';
import { pageMeta } from '#/lib/meta.ts';
import { pageByPath } from '#/lib/pages.ts';
import { posts } from '#/lib/posts.ts';
import { xFollowers } from '#/lib/social.ts';
import config from '#config';
import { siteText } from './site-text.ts';

const page = pageByPath('/about');
const productNames = businesses.map((item) => item.name).join('、');
const githubOwner = config.site.github.split('/').pop() ?? 'SongZihuan';
const xHandle = xFollowers
  ? `@${xFollowers.handle}`
  : `@${config.site.x.split('/').pop() ?? 'songzihuan0630'}`;

const displayedValues = backgroundProfile.values.filter((item) =>
  [
    '优雅胜于优化。',
    '不完美的代码也值得分享。',
    '允许带着不完善先上线。',
    '先弄懂再评价。',
    '内容开放共享。',
  ].includes(item.title),
);

const displayedMethods = backgroundProfile.methodology.filter(
  (line) =>
    line.startsWith('按任务或业务拆模块') ||
    line.startsWith('用 test the module') ||
    line.startsWith('可维护性优先') ||
    line.startsWith('把 Agent 当自动化工具') ||
    line.startsWith('声明式思维') ||
    line.startsWith('文档按读者拆三份'),
);

export const meta = () =>
  pageMeta({
    title: page?.title ?? `${siteText.aboutHeading} - ${config.site.name}`,
    description: page?.description ?? '',
    path: '/about',
    image: page?.ogImage,
    imageAlt: page?.ogImageAlt,
  });

export default function SiteAbout() {
  const { email, github, x } = config.site;

  return (
    <div className="retro-cols retro-cols-2">
      <main id="content" tabIndex={-1} className="retro-main">
        <RetroBreadcrumb
          items={[
            { label: siteText.crumbHome, to: '/' },
            { label: siteText.crumbAbout },
          ]}
        />
        <h1 className="retro-pagetitle">{siteText.aboutHeading}</h1>
        <p className="retro-lead">{siteText.aboutLead}</p>

        <section className="retro-sec" id="who" aria-labelledby="who-h">
          <h2 id="who-h">{siteText.aboutWhoHeading}</h2>
          <p>
            {siteText.aboutWhoBodyPrefix}
            {xHandle}
            {siteText.aboutWhoBodyMid}
            {githubOwner}
            {siteText.aboutWhoBodySuffix}
            {backgroundProfile.location}
            {siteText.aboutWhoBodyEnd}
          </p>
        </section>

        <section className="retro-sec" id="does" aria-labelledby="does-h">
          <h2 id="does-h">{siteText.aboutDoesHeading}</h2>
          <p>{siteText.aboutDoesP1}</p>
          <p>{siteText.aboutDoesP2}</p>
          <h3>{siteText.aboutTimelineHeading}</h3>
          <dl className="retro-timeline">
            {backgroundProfile.timeline.map((item) => (
              <div key={item.period} className="retro-timeline-row">
                <dt>{item.period}</dt>
                <dd>{item.detail}</dd>
              </div>
            ))}
          </dl>
          <p>
            {siteText.aboutDoesSummaryPrefix}
            {catalog.length}
            {siteText.aboutDoesSummaryMid}
            {posts.length}
            {siteText.aboutDoesSummaryMid2}
            <a href="/office">{siteText.aboutDoesSummaryLink}</a>
            {siteText.aboutDoesSummaryMid3}
            {productNames}
            {siteText.aboutDoesSummaryEnd}
          </p>
        </section>

        <section className="retro-sec" id="values" aria-labelledby="values-h">
          <h2 id="values-h">{siteText.aboutValuesHeading}</h2>
          <h3>{siteText.aboutBeliefsHeading}</h3>
          <ul className="retro-bul">
            {displayedValues.map((item) => (
              <li key={item.title}>
                <strong>{item.title}</strong>
                {item.detail}
              </li>
            ))}
          </ul>
          <h3>{siteText.aboutMethodsHeading}</h3>
          <ul className="retro-bul">
            {displayedMethods.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </section>

        <section className="retro-sec" id="xiaoma" aria-labelledby="xiaoma-h">
          <h2 id="xiaoma-h">{siteText.aboutXiaomaHeading}</h2>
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
          <h2 id="toc-h">{siteText.aboutTocHeading}</h2>
          <ul>
            <li>
              <a href="#who">{siteText.aboutWhoHeading}</a>
            </li>
            <li>
              <a href="#does">{siteText.aboutDoesHeading}</a>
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
          <h2 id="site-h">{siteText.aboutSiteLinksHeading}</h2>
          <ul>
            <li>
              <Link to="/projects">
                {siteText.projectsHeading}（{catalog.length} 个）
              </Link>
            </li>
            <li>
              <Link to="/writing">
                {siteText.writingHeading}（{posts.length} 篇）
              </Link>
            </li>
            <li>
              <a href="/office">{siteText.notFoundOffice}</a>
            </li>
          </ul>
        </section>
      </aside>
    </div>
  );
}
