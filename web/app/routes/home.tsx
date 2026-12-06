import { useEffect, useState } from 'react';
import { SiteChrome } from '#/components/layout/site-chrome.tsx';
import { ActivityPanel, Guide, Hero } from '#/components/sections/index.ts';
import { pageMeta } from '#/lib/meta.ts';
import { pageByPath } from '#/lib/pages.ts';
import {
  heroCollapseProgress,
  prefersReducedMotion,
} from '#/lib/scene-runtime.ts';
import { text } from './text.ts';

const page = pageByPath('/');
const HEADER_HEIGHT = 72;

export const meta = () =>
  pageMeta({
    title: page?.title ?? text.heroTitle,
    description: page?.description ?? text.heroSummary,
    path: '/',
  });

function useHeroCollapse(): number {
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    if (prefersReducedMotion()) {
      setProgress(1);
      return;
    }
    let frame = 0;
    const sync = () => {
      frame = 0;
      const headerHeight = window.innerWidth <= 640 ? 64 : HEADER_HEIGHT;
      const next = heroCollapseProgress(
        window.scrollY,
        window.innerHeight,
        headerHeight,
      );
      setProgress((prev) => (Math.abs(prev - next) < 0.002 ? prev : next));
    };
    const onScroll = () => {
      if (!frame) frame = window.requestAnimationFrame(sync);
    };
    sync();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    return () => {
      if (frame) window.cancelAnimationFrame(frame);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, []);

  return progress;
}

export default function Home() {
  const progress = useHeroCollapse();

  return (
    <SiteChrome currentPath="/" variant="home" heroProgress={progress}>
      <Hero
        badge={text.heroBadge}
        title={text.heroTitle}
        summary={text.heroSummary}
        progress={progress}
        fallbackSrc="/images/hero-fallback.webp"
      />
      <div id="home-sections" className="home-sections">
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
      </div>
    </SiteChrome>
  );
}
