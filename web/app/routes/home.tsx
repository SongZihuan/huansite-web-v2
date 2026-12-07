import { SiteChrome } from '#/components/layout/site-chrome.tsx';
import { WorldExperience } from '#/components/world-scene/index.ts';
import { githubData } from '#/lib/catalog.ts';
import { pageMeta } from '#/lib/meta.ts';
import { pageByPath } from '#/lib/pages.ts';
import { xFollowers } from '#/lib/social.ts';
import { text } from './text.ts';

const page = pageByPath('/');

export const meta = () =>
  pageMeta({
    title: page?.title ?? text.homeTitle,
    description: page?.description ?? text.homeSummary,
    path: '/',
  });

export default function Home() {
  return (
    <SiteChrome currentPath="/" variant="world">
      <WorldExperience
        contributions={githubData.contributions}
        xFollowers={xFollowers}
      />
    </SiteChrome>
  );
}
