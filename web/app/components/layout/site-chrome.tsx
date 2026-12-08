import type { ReactNode } from 'react';
import config from '#config';
import { SiteFooter } from './footer.tsx';
import { SiteHeader } from './header.tsx';
import { text } from './text.ts';

/**
 * default：标准宽度内容页。narrow：长文、对话、404 的窄栏。
 * world：首页全幅舞台，页头浮在画面上，主内容不留边。
 */
type ChromeVariant = 'default' | 'narrow' | 'world';

const SHELL_CLASS: Record<ChromeVariant, string> = {
  default: 'site-shell',
  narrow: 'site-shell',
  world: 'site-shell site-shell--world',
};

const MAIN_CLASS: Record<ChromeVariant, string> = {
  default: 'page-main',
  narrow: 'page-main page-main--narrow',
  world: 'page-main--world',
};

export function SiteChrome(props: {
  currentPath: string;
  children: ReactNode;
  variant?: ChromeVariant;
}) {
  const variant = props.variant ?? 'default';
  return (
    <div className={SHELL_CLASS[variant]}>
      <a className="skip" href="#content">
        {text.skip}
      </a>
      <SiteHeader currentPath={props.currentPath} brand={config.site.name} />
      <main id="content" tabIndex={-1} className={MAIN_CLASS[variant]}>
        {props.children}
      </main>
      <SiteFooter />
    </div>
  );
}
