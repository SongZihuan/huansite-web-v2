import config from '@huansite/config' with { type: 'json' };
import { useEffect } from 'react';
import {
  Links,
  Meta,
  Outlet,
  Scripts,
  useLocation,
  useMatches,
} from 'react-router';
import { scheduleGoogleAnalytics } from '#/lib/analytics.ts';
import {
  documentSurfaceMeta,
  resolveDocumentSurface,
} from '#/lib/document-surface.ts';
import { htmlLang, localeFromPathname } from '#/lib/locale.ts';
import { registerServiceWorker } from '#/lib/register-sw.ts';
import { SiteVerificationMetas } from '#/lib/site-verification.ts';
import { useSiteAnalytics } from '#/routes/site-analytics.ts';
import './app.css';

export const links = () => [
  { rel: 'icon', href: '/favicon.ico', sizes: '48x48' },
  {
    rel: 'icon',
    type: 'image/png',
    href: '/icon-192.png',
    sizes: '192x192',
  },
  { rel: 'apple-touch-icon', href: '/apple-touch-icon.png' },
  { rel: 'manifest', href: '/site.webmanifest' },
];

export default function Root() {
  const location = useLocation();
  useEffect(() => {
    scheduleGoogleAnalytics(config.site.gaMeasurementId);
    registerServiceWorker();
  }, []);
  useSiteAnalytics(location.pathname, location.search);
  const matches = useMatches();
  const locale = localeFromPathname(location.pathname);
  const { surface, colorScheme, themeColor } = documentSurfaceMeta(
    resolveDocumentSurface(matches),
  );

  return (
    <html
      lang={htmlLang(locale)}
      data-surface={surface === 'office' ? 'office' : undefined}
    >
      <head>
        <meta charSet="utf-8" />
        <SiteVerificationMetas />
        <meta
          name="viewport"
          content="width=device-width, initial-scale=1, interactive-widget=resizes-content"
        />
        <meta name="color-scheme" content={colorScheme} />
        {themeColor ? <meta name="theme-color" content={themeColor} /> : null}
        <Meta />
        <Links />
      </head>
      <body>
        <Outlet />
        <Scripts />
      </body>
    </html>
  );
}
