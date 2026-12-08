import { officeNavItems } from '#/lib/site-meta.ts';
import { text } from './text.ts';

export function SiteHeader(props: { currentPath: string; brand: string }) {
  return (
    <header className="site-header">
      <div className="site-header-inner">
        <a className="brand" href="/office">
          <img
            className="brand-mark"
            src="/brand/logo-256.webp"
            alt=""
            width={26}
            height={26}
          />
          <span>{props.brand}</span>
          <span className="sr-only">{text.brandHomeHint}</span>
        </a>
        <a className="office-home-link" href="/">
          <span>{text.officialSite}</span>
          <span className="sr-only">{text.officialSiteHint}</span>
        </a>
        <nav className="site-nav" aria-label={text.nav}>
          <ul>
            {officeNavItems.map((item) => (
              <li key={item.path}>
                <a
                  href={item.path}
                  aria-current={
                    item.path === props.currentPath ? 'page' : undefined
                  }
                >
                  {item.label}
                </a>
              </li>
            ))}
          </ul>
        </nav>
      </div>
    </header>
  );
}
