import { SiteChrome } from '#/components/layout/site-chrome.tsx';
import { WorldExperience } from '#/components/world-scene/index.ts';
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
    <SiteChrome currentPath="/" variant="world">
      <WorldExperience />
    </SiteChrome>
  );
}
