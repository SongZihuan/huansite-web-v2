import type { ReactNode } from 'react';
import config from '#config';
import { SiteFooter } from './footer.tsx';
import { SiteHeader } from './header.tsx';
import { text } from './text.ts';

export function SiteChrome(props: {
  currentPath: string;
  children: ReactNode;
}) {
  return (
    <>
      <a className="skip" href="#content">
        {text.skip}
      </a>
      <SiteHeader currentPath={props.currentPath} brand={config.site.name} />
      <main id="content">{props.children}</main>
      <SiteFooter />
    </>
  );
}
