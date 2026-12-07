import { navPages } from '#/lib/pages.ts';
import { text } from './text.ts';

export function SiteHeader(props: { currentPath: string; brand: string }) {
  return (
    <header className="site-header">
      <div className="site-header-inner">
        <a className="brand" href="/">
          <img
            className="brand-mark"
            src="/brand/logo-256.webp"
            alt=""
            width={26}
            height={26}
          />
          <span>{props.brand}</span>
        </a>
        <nav className="site-nav" aria-label={text.nav}>
          <ul>
            {navPages().map((page) => (
              <li key={page.path}>
                <a
                  href={page.path}
                  aria-current={
                    page.path === props.currentPath ? 'page' : undefined
                  }
                >
                  {page.navLabel}
                </a>
              </li>
            ))}
          </ul>
        </nav>
      </div>
    </header>
  );
}
