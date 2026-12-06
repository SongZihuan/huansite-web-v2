import type { CSSProperties, ReactNode } from 'react';
import config from '#config';
import { SiteFooter } from './footer.tsx';
import { SiteHeader } from './header.tsx';
import { text } from './text.ts';

export function SiteChrome(props: {
  currentPath: string;
  children: ReactNode;
  variant?: 'default' | 'narrow' | 'home';
  heroProgress?: number;
}) {
  const variant = props.variant ?? 'default';
  const isHome = variant === 'home';
  const shellClass = isHome ? 'site-shell site-shell--hero' : 'site-shell';
  const mainClass =
    variant === 'home'
      ? 'page-main--home'
      : variant === 'narrow'
        ? 'page-main page-main--narrow'
        : 'page-main';
  const shellStyle = isHome
    ? ({ '--hero-p': String(props.heroProgress ?? 0) } as CSSProperties)
    : undefined;

  return (
    <div className={shellClass} style={shellStyle}>
      <a className="skip" href="#content">
        {text.skip}
      </a>
      <SiteHeader currentPath={props.currentPath} brand={config.site.name} />
      <main id="content" className={mainClass}>
        {props.children}
      </main>
      <SiteFooter />
    </div>
  );
}
