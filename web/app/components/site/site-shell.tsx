import type { ReactNode } from 'react';
import { Link } from 'react-router';
import {
  BUILD_DATE,
  formatChineseDate,
  formatCopyrightYears,
} from '#/lib/date.ts';
import { localeFromPathname, localizePathname } from '#/lib/locale.ts';
import { codehuanFor, identityFor } from '#/lib/locale-data.ts';
import { footerLinkUrl } from '#/lib/referral-url.ts';
import { siteIdentity } from '#/lib/site-identity.ts';
import { siteNavItems } from '#/lib/site-meta.ts';
import { brandCopyEn, navLabelFor } from '#/lib/ui-copy.ts';
import { websiteByDomain } from '#/lib/website.ts';
import { siteUiCopy } from './copy.ts';
import { LangSwitch } from './lang-switch.tsx';
import { RetroSiteLink } from './site-link.tsx';

function isNavActive(currentPath: string, navPath: string): boolean {
  if (navPath === '/' || navPath === '/en') return currentPath === navPath;
  if (navPath === '/writing' || navPath === '/en/writing') {
    return currentPath === navPath || currentPath.startsWith(`${navPath}/`);
  }
  return currentPath === navPath;
}

function localizedNavPath(path: string, locale: 'zh' | 'en'): string {
  if (path === '/office') return '/office';
  return localizePathname(path, locale);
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
  const locale = localeFromPathname(props.currentPath);
  const text = siteUiCopy(locale);
  const codehuan = codehuanFor(locale);
  const identity = identityFor(locale);
  const { name } = siteIdentity;
  const nav = siteNavItems;
  const updatedDate =
    locale === 'en' ? BUILD_DATE : formatChineseDate(BUILD_DATE);
  const copyrightName =
    locale === 'en'
      ? identity.legalName
      : (siteRecord?.copyright.name ?? siteIdentity.legalName);
  const copyrightYears = formatCopyrightYears(
    BUILD_DATE,
    siteRecord?.copyright.startYear,
  );
  const filings = siteRecord
    ? [siteRecord.filing.icp, siteRecord.filing.publicSecurity]
    : [];
  const homePath = localizePathname('/', locale);
  const privacyPath = localizePathname('/privacy', locale);
  const brandName = locale === 'en' ? brandCopyEn.siteName : name;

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
            <Link className="retro-logo" to={homePath}>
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
                  alt={brandName}
                />
              </picture>
              <span className="retro-logo-name" aria-hidden="true">
                {brandName}
              </span>
            </Link>
          </div>
          <nav className="retro-mainnav" aria-label={text.mainNavLabel}>
            <ul>
              {nav.map((page) => {
                const href = localizedNavPath(page.path, locale);
                const active = isNavActive(props.currentPath, href);
                const label = navLabelFor(
                  locale,
                  page.path,
                  page.navLabel ?? page.path,
                );
                return (
                  <li key={page.path}>
                    {isOfficeNavPath(page.path) ? (
                      <a href={href} aria-current={active ? 'page' : undefined}>
                        {label}
                      </a>
                    ) : (
                      <Link
                        to={href}
                        aria-current={active ? 'page' : undefined}
                      >
                        {label}
                      </Link>
                    )}
                  </li>
                );
              })}
              <li className="retro-lang-nav-item">
                <LangSwitch
                  locale={locale}
                  currentPath={props.currentPath}
                  variant="nav"
                />
              </li>
            </ul>
          </nav>
        </header>

        {props.children}

        <footer className="retro-footer">
          <LangSwitch
            locale={locale}
            currentPath={props.currentPath}
            variant="footer"
          />
          <ul>
            {nav.map((page) => {
              const href = localizedNavPath(page.path, locale);
              const label = navLabelFor(
                locale,
                page.path,
                page.navLabel ?? page.path,
              );
              return (
                <li key={page.path}>
                  {isOfficeNavPath(page.path) ? (
                    <a href={href}>{label}</a>
                  ) : (
                    <Link to={href}>{label}</Link>
                  )}
                </li>
              );
            })}
            <li>
              <Link to={privacyPath}>{text.privacy}</Link>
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
            {locale === 'en' ? (
              brandCopyEn.copyright
            ) : (
              <>
                {text.footerCopyrightSymbol}
                {copyrightYears} {copyrightName}
              </>
            )}
          </p>
          {locale === 'zh' ? (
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
          ) : null}
        </footer>
      </div>
    </div>
  );
}
