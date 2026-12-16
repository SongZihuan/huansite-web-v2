import config from '#config';
import { GitHubIcon, MailIcon, XIcon } from './icons.tsx';
import { text } from './text.ts';

const links = [
  { href: config.site.github, label: text.github, icon: GitHubIcon },
  { href: config.site.x, label: text.x, icon: XIcon },
  { href: `mailto:${config.site.email}`, label: text.email, icon: MailIcon },
  {
    href: 'https://tools.song-zh.com/?utm_source=song-zh&utm_medium=referral',
    label: text.toolbox,
    icon: null,
  },
] as const;

export function SiteFooter() {
  return (
    <footer className="site-footer">
      <ul>
        {links.map((link) => {
          const Icon = link.icon;
          return (
            <li key={link.label}>
              <a
                href={link.href}
                className={Icon ? undefined : 'site-footer-toolbox'}
              >
                {Icon ? (
                  <>
                    <Icon />
                    <span className="sr-only">{link.label}</span>
                  </>
                ) : (
                  link.label
                )}
              </a>
            </li>
          );
        })}
      </ul>
    </footer>
  );
}
