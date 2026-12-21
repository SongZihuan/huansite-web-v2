import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { codehuan } from '#/lib/codehuan.ts';
import {
  BUILD_DATE,
  formatChineseDate,
  formatCopyrightYears,
} from '#/lib/date.ts';
import { footerLinkUrl } from '#/lib/referral-url.ts';
import { siteIdentity } from '#/lib/site-identity.ts';
import { siteNavItems } from '#/lib/site-meta.ts';
import { websiteByDomain } from '#/lib/website.ts';
import { RetroSiteLink } from './site-link.tsx';
import { text } from './text.ts';

function isNavActive(currentPath: string, navPath: string): boolean {
  if (navPath === '/') return currentPath === '/';
  if (navPath === '/writing') {
    return currentPath === '/writing' || currentPath.startsWith('/writing/');
  }
  return currentPath === navPath;
}

/** 办公室走整页跳转，与 RetroSiteLink 对 /office 的处理一致。 */
function isOfficeNavPath(path: string): boolean {
  return path === '/office' || path.startsWith('/office/');
}

const siteRecord = websiteByDomain('song-zh.com');

/**
 * 官网统一框架：顶部细条、深蓝顶栏、主导航条（全页唯一 nav 地标）、页面主区与深蓝页脚。
 */
export function RetroSiteShell(props: {
  currentPath: string;
  children: ReactNode;
}) {
  const { name } = siteIdentity;
  const nav = siteNavItems;
  const updatedDate = formatChineseDate(BUILD_DATE);
  const copyrightName = siteRecord?.copyright.name ?? siteIdentity.legalName;
  const copyrightYears = formatCopyrightYears(
    BUILD_DATE,
    siteRecord?.copyright.startYear,
  );
  const filings = siteRecord
    ? [siteRecord.filing.icp, siteRecord.filing.publicSecurity]
    : [];

  return (
    <div className="retro-site">
      <a className="retro-skip" href="#content">
        {text.skip}
      </a>
      <div className="retro-page">
        <header className="retro-header">
          <div className="retro-strip">
            <div className="retro-strip-in">
              <span>
                {copyrightName} <time dateTime={BUILD_DATE}>{updatedDate}</time>
                {text.stripUpdateSuffix}
              </span>
              <ul className="retro-strip-links">
                {codehuan.headerLinks.map((item) => (
                  <li key={`${item.url}:${item.label}`}>
                    <RetroSiteLink href={item.url}>{item.label}</RetroSiteLink>
                  </li>
                ))}
              </ul>
            </div>
          </div>
          <div className="retro-masthead">
            <Link className="retro-logo" to="/">
              <picture className="retro-logo-mark">
                <source
                  type="image/webp"
                  srcSet="/brand/logo-64.webp 64w, /brand/logo-128.webp 128w, /brand/logo-256.webp 256w"
                  sizes="44px"
                />
                <img
                  src="/brand/logo-128.png"
                  srcSet="/brand/logo-64.png 64w, /brand/logo-128.png 128w, /brand/logo-256.png 256w"
                  sizes="44px"
                  width={44}
                  height={44}
                  alt={name}
                />
              </picture>
              <span className="retro-logo-name" aria-hidden="true">
                {name}
              </span>
            </Link>
          </div>
          <nav className="retro-mainnav" aria-label={text.mainNavLabel}>
            <ul>
              {nav.map((page) => {
                const active = isNavActive(props.currentPath, page.path);
                return (
                  <li key={page.path}>
                    {isOfficeNavPath(page.path) ? (
                      <a
                        href={page.path}
                        aria-current={active ? 'page' : undefined}
                      >
                        {page.navLabel}
                      </a>
                    ) : (
                      <Link
                        to={page.path}
                        aria-current={active ? 'page' : undefined}
                      >
                        {page.navLabel}
                      </Link>
                    )}
                  </li>
                );
              })}
            </ul>
          </nav>
        </header>

        {props.children}

        <footer className="retro-footer">
          <ul>
            {nav.map((page) => (
              <li key={page.path}>
                {isOfficeNavPath(page.path) ? (
                  <a href={page.path}>{page.navLabel}</a>
                ) : (
                  <Link to={page.path}>{page.navLabel}</Link>
                )}
              </li>
            ))}
            <li>
              <Link to="/privacy">{text.privacy}</Link>
            </li>
            {codehuan.footerLinks.map((item) => (
              <li key={`${item.url}:${item.label}`}>
                <RetroSiteLink href={footerLinkUrl(item.url)}>
                  {item.label}
                </RetroSiteLink>
              </li>
            ))}
          </ul>
          <p>
            {text.footerCopyrightSymbol}
            {copyrightYears} {copyrightName}
          </p>
          <p className="retro-footer-filings">
            {filings.map((filing) => (
              <a
                key={filing.url}
                href={filing.url}
                target="_blank"
                rel="noopener noreferrer"
              >
                {filing.number}
              </a>
            ))}
          </p>
        </footer>
      </div>
    </div>
  );
}
