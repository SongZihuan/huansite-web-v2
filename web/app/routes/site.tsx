/**
 * 官网页面的共享布局路由：/、/about、/businesses、/projects、/writing、/writing/:slug、/privacy。
 * 不引入任何 3D 或 story 模块，保证官网静态页轻量且零 3D 依赖。
 */
import { Outlet, useLocation } from 'react-router';
import { RetroSiteShell } from '#/components/site/site-shell.tsx';

function normalizePath(pathname: string): string {
  return pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname;
}

export default function SiteLayout() {
  const location = useLocation();
  const pathname = normalizePath(location.pathname);

  return (
    <RetroSiteShell
      currentPath={pathname}
      currentHref={`${pathname}${location.search}${location.hash}`}
    >
      <Outlet />
    </RetroSiteShell>
  );
}
