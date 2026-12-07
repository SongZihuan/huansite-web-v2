import { SiteChrome } from '#/components/layout/site-chrome.tsx';
import { pageMeta } from '#/lib/meta.ts';
import config from '#config';
import { text } from './text.ts';

export const meta = () =>
  pageMeta({
    title: `${text.notFoundTitle} - ${config.site.name}`,
    description: text.notFoundSummary,
    path: '/404',
    index: false,
  });

export default function NotFound() {
  return (
    <SiteChrome currentPath="/404" variant="narrow">
      <section className="not-found" aria-labelledby="not-found-title">
        <div className="not-found-grid" aria-hidden="true" />
        <p className="kicker">{text.notFoundCode}</p>
        <h1 id="not-found-title">{text.notFoundTitle}</h1>
        <p>{text.notFoundSummary}</p>
        <a className="cta-link" href="/">
          {text.notFoundHome}
        </a>
      </section>
    </SiteChrome>
  );
}
