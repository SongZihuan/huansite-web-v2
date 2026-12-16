import config from '#config';
import { GitHubIcon, MailIcon, XIcon } from './icons.tsx';
import { text } from './text.ts';

const links = [
  { href: config.site.github, label: text.github, icon: GitHubIcon },
  { href: config.site.x, label: text.x, icon: XIcon },
  { href: `mailto:${config.site.email}`, label: text.email, icon: MailIcon },
] as const;

export function SiteFooter() {
  return (
    <footer className="site-footer">
      <ul>
        {links.map((link) => {
          const Icon = link.icon;
          return (
            <li key={link.label}>
              <a href={link.href}>
                <Icon />
                <span className="sr-only">{link.label}</span>
              </a>
            </li>
          );
        })}
      </ul>
    </footer>
  );
}
