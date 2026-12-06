import { navPages } from '#/lib/pages.ts';
import { text } from './text.ts';

export function SiteHeader(props: { currentPath: string; brand: string }) {
  return (
    <header className="site-header">
      <a className="brand" href="/">
        {props.brand}
      </a>
      <nav aria-label={text.nav}>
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
    </header>
  );
}
