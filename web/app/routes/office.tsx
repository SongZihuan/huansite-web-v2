import { SiteChrome } from '#/components/layout/site-chrome.tsx';
import { pageMeta } from '#/lib/meta.ts';
import { pageByPath } from '#/lib/pages.ts';
import { text } from './text.ts';

const page = pageByPath('/office');

export const meta = () =>
  pageMeta({
    title: page?.title ?? text.officeTitle,
    description: page?.description ?? text.officeSummary,
    path: '/office',
  });

export default function Office() {
  return (
    <SiteChrome currentPath="/office">
      <h1>{text.officeTitle}</h1>
      <p>{text.officeSummary}</p>
    </SiteChrome>
  );
}
