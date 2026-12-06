import { SiteChrome } from '#/components/layout/site-chrome.tsx';
import { ActivityPanel } from '#/components/sections/activity.tsx';
import { Guide } from '#/components/sections/guide.tsx';
import { Hero } from '#/components/sections/hero.tsx';
import { pageMeta } from '#/lib/meta.ts';
import { pageByPath } from '#/lib/pages.ts';
import { text } from './text.ts';

const page = pageByPath('/');

export const meta = () =>
  pageMeta({
    title: page?.title ?? text.heroTitle,
    description: page?.description ?? text.heroSummary,
    path: '/',
  });

export default function Home() {
  return (
    <SiteChrome currentPath="/">
      <Hero title={text.heroTitle} summary={text.heroSummary} />
      <ActivityPanel
        title={text.activityTitle}
        summary={text.activitySummary}
      />
      <Guide
        title={text.guideTitle}
        items={[
          {
            href: '/office',
            title: text.officeTitle,
            summary: text.officeSummary,
          },
          { href: '/chat', title: text.chatTitle, summary: text.chatSummary },
          {
            href: '/projects',
            title: text.projectsTitle,
            summary: text.projectsSummary,
          },
        ]}
      />
    </SiteChrome>
  );
}
