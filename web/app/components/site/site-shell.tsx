import type { ReactNode } from 'react';
import { Link } from 'react-router';
import {
  BUILD_DATE,
  formatChineseDate,
  formatCopyrightYears,
} from '#/lib/date.ts';
import { siteNavItems } from '#/lib/site-meta.ts';
import config from '#config';
import { text } from './text.ts';

function isNavActive(currentPath: string, navPath: string): boolean {
  if (navPath === '/') return currentPath === '/';
  if (navPath === '/writing') {
    return currentPath === '/writing' || currentPath.startsWith('/writing/');
  }
  return currentPath === navPath;
}

/**
 * 官网统一框架：顶部细条、深蓝顶栏、主导航条（全页唯一 nav 地标）、页面主区与深蓝页脚。
 */
export function RetroSiteShell(props: {
  currentPath: string;
  children: ReactNode;
}) {
  const { name, legalName, github, x, email, filings } = config.site;
  const contactHref = props.currentPath === '/' ? '#contact' : '/about#contact';
  const nav = siteNavItems;
  const updatedDate = formatChineseDate(BUILD_DATE);
  const copyrightYears = formatCopyrightYears(BUILD_DATE);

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
                {legalName} <time dateTime={BUILD_DATE}>{updatedDate}</time>
                {text.stripUpdateSuffix}
              </span>
              <ul className="retro-strip-links">
                <li>
                  <a href={github}>{text.github}</a>
                </li>
                <li>
                  <a href={x}>{text.x}</a>
                </li>
                <li>
                  <a href={contactHref}>{text.contactLink}</a>
                </li>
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
                  <li
                    key={page.path}
                    className={page.navAccent ? 'retro-nav-office' : undefined}
                  >
                    {page.navAccent ? (
                      <a href={page.path}>{page.navLabel}</a>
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
                {page.navAccent ? (
                  <a href={page.path}>{page.navLabel}</a>
                ) : (
                  <Link to={page.path}>{page.navLabel}</Link>
                )}
              </li>
            ))}
            <li>
              <Link to="/privacy">{text.privacy}</Link>
            </li>
            <li>
              <a href={github}>{text.github}</a>
            </li>
            <li>
              <a href={x}>{text.x}</a>
            </li>
            <li>
              <a href={`mailto:${email}`}>{text.email}</a>
            </li>
            <li>
              <a href="https://tools.song-zh.com/?utm_source=song-zh&utm_medium=referral">
                {text.toolbox}
              </a>
            </li>
          </ul>
          <p>
            {text.footerCopyrightSymbol}
            {copyrightYears} {legalName}
          </p>
          <p className="retro-footer-filings">
            {filings.map((filing) => (
              <a
                key={filing.url}
                href={filing.url}
                target="_blank"
                rel="noopener noreferrer"
              >
                {filing.label}
              </a>
            ))}
          </p>
        </footer>
      </div>
    </div>
  );
}
