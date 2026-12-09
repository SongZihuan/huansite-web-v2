import type { ReactNode } from 'react';
import config from '#config';
import { SiteFooter } from './footer.tsx';
import { SiteHeader } from './header.tsx';
import {
  type ChromeVariant,
  SiteChromeShell,
  shouldRenderSiteChromeBars,
} from './site-chrome-shell.ts';
import { text } from './text.ts';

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
      header={
        showBars ? (
          <SiteHeader
            currentPath={props.currentPath}
            brand={config.site.name}
          />
        ) : null
      }
      footer={showBars ? <SiteFooter /> : null}
    >
      {props.children}
    </SiteChromeShell>
  );
}
