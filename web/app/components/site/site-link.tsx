import type { ReactNode } from 'react';
import { Link, useLocation } from 'react-router';
import { localeFromPathname, siteHref } from '#/lib/locale.ts';

/** 站内无锚点路径用路由 Link，外链、邮件、办公室与带锚点地址用普通 a。 */
export function RetroSiteLink(props: {
  href: string;
  children: ReactNode;
  className?: string;
  title?: string;
}) {
  const href = siteHref(props.href, localeFromPathname(useLocation().pathname));
  const native =
    /^(https?:|mailto:)/.test(href) ||
    href.startsWith('/office') ||
    href.startsWith('/en/office') ||
    href.includes('#');
  if (native) {
    return (
      <a className={props.className} href={href} title={props.title}>
        {props.children}
      </a>
    );
  }
  return (
    <Link className={props.className} to={href} title={props.title}>
      {props.children}
    </Link>
  );
}
