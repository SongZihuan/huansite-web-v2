import { useEffect } from 'react';
import { Links, Meta, Outlet, Scripts } from 'react-router';
import { scheduleGoogleAnalytics } from '#/lib/analytics.ts';
import config from '#config';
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
  useEffect(() => scheduleGoogleAnalytics(config.site.gaMeasurementId), []);

  return (
    <html lang="zh-CN">
      <head>
        <meta charSet="utf-8" />
        <meta
          name="viewport"
          content="width=device-width, initial-scale=1, interactive-widget=resizes-content"
        />
        <meta name="color-scheme" content="light dark" />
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
