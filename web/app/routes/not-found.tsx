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
    <SiteChrome currentPath="/404">
      <h1>{text.notFoundTitle}</h1>
      <p>{text.notFoundSummary}</p>
      <p>
        <a href="/">{text.notFoundHome}</a>
      </p>
    </SiteChrome>
  );
}
