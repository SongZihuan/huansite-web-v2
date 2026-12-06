import { type RefObject, useEffect, useRef, useState } from 'react';
import {
  type HeroMetrics,
  SiteChrome,
} from '#/components/layout/site-chrome.tsx';
import { ActivityPanel, Guide, Hero } from '#/components/sections/index.ts';
import { pageMeta } from '#/lib/meta.ts';
import { pageByPath } from '#/lib/pages.ts';
import {
  heroCollapseProgress,
  prefersReducedMotion,
} from '#/lib/scene-runtime.ts';
import { text } from './text.ts';

const page = pageByPath('/');

export const meta = () =>
  pageMeta({
    title: page?.title ?? text.heroTitle,
    description: page?.description ?? text.heroSummary,
    path: '/',
  });

function measureHeroMetrics(runway: HTMLElement | null): HeroMetrics {
  const fallbackHeader = window.innerWidth <= 640 ? 64 : 72;
  const headerEl = document.querySelector('.site-header');
  const headerHeight =
    headerEl?.getBoundingClientRect().height || fallbackHeader;
  const runwayHeight =
    runway?.getBoundingClientRect().height || Math.max(window.innerHeight, 540);
  const progress = heroCollapseProgress(
    window.scrollY,
    runwayHeight,
    headerHeight,
  );
  return { progress, runwayHeight, headerHeight };
}

function sameMetrics(a: HeroMetrics, b: HeroMetrics): boolean {
  return (
    Math.abs(a.progress - b.progress) < 0.002 &&
    a.runwayHeight === b.runwayHeight &&
    a.headerHeight === b.headerHeight
  );
}

function useHeroCollapse(
  runwayRef: RefObject<HTMLElement | null>,
): HeroMetrics {
  const [metrics, setMetrics] = useState<HeroMetrics>({ progress: 0 });

  useEffect(() => {
    if (prefersReducedMotion()) {
      setMetrics({ progress: 1 });
      return;
    }
    let frame = 0;
    const sync = () => {
      frame = 0;
      const next = measureHeroMetrics(runwayRef.current);
      setMetrics((prev) => (sameMetrics(prev, next) ? prev : next));
    };
    const schedule = () => {
      if (!frame) frame = window.requestAnimationFrame(sync);
    };
    sync();
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule, { passive: true });
    const observer =
      typeof ResizeObserver !== 'undefined' && runwayRef.current
        ? new ResizeObserver(schedule)
        : null;
    if (observer && runwayRef.current) observer.observe(runwayRef.current);
    return () => {
      if (frame) window.cancelAnimationFrame(frame);
      observer?.disconnect();
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
    };
  }, [runwayRef]);

  return metrics;
}

export default function Home() {
  const runwayRef = useRef<HTMLElement>(null);
  const heroMetrics = useHeroCollapse(runwayRef);

  return (
    <SiteChrome currentPath="/" variant="home" heroMetrics={heroMetrics}>
      <Hero
        runwayRef={runwayRef}
        badge={text.heroBadge}
        title={text.heroTitle}
        summary={text.heroSummary}
        progress={heroMetrics.progress}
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
