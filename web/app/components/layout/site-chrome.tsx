import type { CSSProperties, ReactNode } from 'react';
import config from '#config';
import { SiteFooter } from './footer.tsx';
import { SiteHeader } from './header.tsx';
import { text } from './text.ts';

export type HeroMetrics = {
  readonly progress: number;
  readonly runwayHeight?: number;
  readonly headerHeight?: number;
};

function heroShellStyle(metrics?: HeroMetrics): CSSProperties | undefined {
  if (!metrics) return undefined;
  const vars: Record<string, string> = {
    '--hero-p': String(metrics.progress),
  };
  if (metrics.runwayHeight && metrics.runwayHeight > 0) {
    vars['--hero-stage-h'] = `${metrics.runwayHeight}px`;
  }
  if (metrics.headerHeight && metrics.headerHeight > 0) {
    vars['--hero-header-h'] = `${metrics.headerHeight}px`;
  }
  return vars as CSSProperties;
}

type ChromeVariant = 'default' | 'narrow' | 'home' | 'world';

const SHELL_CLASS: Record<ChromeVariant, string> = {
  default: 'site-shell',
  narrow: 'site-shell',
  home: 'site-shell site-shell--hero',
  world: 'site-shell site-shell--world',
};

const MAIN_CLASS: Record<ChromeVariant, string> = {
  default: 'page-main',
  narrow: 'page-main page-main--narrow',
  home: 'page-main--home',
  world: 'page-main--world',
};

export function SiteChrome(props: {
  currentPath: string;
  children: ReactNode;
  variant?: ChromeVariant;
  heroMetrics?: HeroMetrics;
}) {
  const variant = props.variant ?? 'default';
  const isHome = variant === 'home';

  return (
    <div
      className={SHELL_CLASS[variant]}
      style={isHome ? heroShellStyle(props.heroMetrics) : undefined}
    >
      <a className="skip" href="#content">
        {text.skip}
      </a>
      <SiteHeader currentPath={props.currentPath} brand={config.site.name} />
      <main id="content" className={MAIN_CLASS[variant]}>
        {props.children}
      </main>
      <SiteFooter />
    </div>
  );
}
