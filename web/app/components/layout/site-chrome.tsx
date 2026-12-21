import type { ReactNode } from 'react';
import { siteIdentity } from '#/lib/site-identity.ts';
import { siteNavItems } from '#/lib/site-meta.ts';
import { SiteFooter } from './footer.tsx';
import { SiteHeader } from './header.tsx';
import {
  type ChromeVariant,
  type OfficialNav,
  SiteChromeShell,
  shouldRenderSiteChromeBars,
} from './site-chrome-shell.ts';
import { text } from './text.ts';

/** 3D 体验里回官网的导航：官网主导航里的文字页（首页、关于、业务、项目、文章）加隐私政策。 */
const officialNav: OfficialNav = {
  label: text.officialNavLabel,
  links: [
    ...siteNavItems
      .filter((page) => page.path !== '/office')
      .map((page) => ({ href: page.path, label: page.navLabel ?? page.path })),
    { href: '/privacy', label: text.privacy },
  ],
};

export function SiteChrome(props: {
  currentPath: string;
  children: ReactNode;
  variant?: ChromeVariant;
}) {
  const variant = props.variant ?? 'default';
  const showBars = shouldRenderSiteChromeBars(variant);
  return (
    <SiteChromeShell
      variant={variant}
      skipLabel={text.skip}
      officialNav={officialNav}
      header={
        showBars ? (
          <SiteHeader
            currentPath={props.currentPath}
            brand={siteIdentity.name}
          />
        ) : null
      }
      footer={showBars ? <SiteFooter /> : null}
    >
      {props.children}
    </SiteChromeShell>
  );
}
