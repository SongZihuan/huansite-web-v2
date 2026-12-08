import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { navPages } from '#/lib/pages.ts';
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
  const { name, github, x, email } = config.site;
  const contactHref = props.currentPath === '/' ? '#contact' : '/about#contact';
  const nav = navPages();

  return (
    <div className="retro-site">
      <a className="retro-skip" href="#content">
        {text.skip}
      </a>
      <div className="retro-page">
        <header className="retro-header">
          <div className="retro-strip">
            <div className="retro-strip-in">
              <span>{text.stripSlogan}</span>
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
              <span className="retro-logo-mark" aria-hidden="true">
                &lt;/&gt;
              </span>
              <span className="retro-logo-name">{name}</span>
            </Link>
            <span className="retro-tagline">{text.tagline}</span>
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
              <a href={github}>{text.github}</a>
            </li>
            <li>
              <a href={x}>{text.x}</a>
            </li>
            <li>
              <a href={`mailto:${email}`}>{text.email}</a>
            </li>
          </ul>
          <p>
            {text.footerCopyrightPrefix}
            {name}
            {text.footerCopyrightSuffix}
          </p>
        </footer>
      </div>
    </div>
  );
}
