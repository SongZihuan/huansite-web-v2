import { type RefObject, useEffect, useRef, useState } from 'react';
import {
  type HeroMetrics,
  SiteChrome,
} from '#/components/layout/site-chrome.tsx';
import {
  ActivityPanel,
  BusinessCards,
  FeaturedProjects,
  Guide,
  Hero,
} from '#/components/sections/index.ts';
import { businesses } from '#/lib/businesses.ts';
import { catalog, featuredProjects, githubData } from '#/lib/catalog.ts';
import { pageMeta } from '#/lib/meta.ts';
import { pageByPath } from '#/lib/pages.ts';
import {
  heroCollapseProgress,
  prefersReducedMotion,
} from '#/lib/scene-runtime.ts';
import { xFollowers } from '#/lib/social.ts';
import config from '#config';
import { text } from './text.ts';

const page = pageByPath('/');
const featured = featuredProjects(catalog);
const followers = xFollowers
  ? { href: config.site.x, count: xFollowers.followers }
  : null;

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
          totalPrefix={text.activityTotalPrefix}
          totalSuffix={text.activityTotalSuffix}
          emptyText={text.activityEmpty}
          profileHref={config.site.github}
          profileLabel={text.activityProfile}
          contributions={githubData.contributions}
          followers={followers}
        />
        <FeaturedProjects
          title={text.featuredTitle}
          moreLabel={text.featuredMore}
          moreHref="/projects"
          items={featured}
        />
        <BusinessCards
          title={text.businessTitle}
          linkLabel={text.businessLink}
          items={businesses}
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
