/**
 * 依赖输入：当前路径 currentPath、初始展开态（供单测使用）、officeNavItems 与内容仓外链。
 * 目标输出：悬浮在 3D 办公室右上角的圆形导航菜单按钮与小面板（含办公室、对话、项目、官网与 GitHub/X/邮箱），
 *   支持键盘打开/关闭、Esc 关闭并归还焦点与点外部关闭。
 * 任务边界：纯界面与菜单开关交互，不持有路由或业务状态；用 createElement 编写以便直接单测。
 */
import {
  createElement,
  type ReactElement,
  useEffect,
  useId,
  useRef,
  useState,
} from 'react';
import {
  localeFromPathname,
  localizePathname,
  switchLocaleHref,
} from '#/lib/locale.ts';
import { siteIdentity } from '#/lib/site-identity.ts';
import { officeNavItems } from '#/lib/site-meta.ts';
import { storyHudCopy } from './copy.ts';
import {
  CloseIcon,
  GitHubSvgIcon,
  MailSvgIcon,
  MenuIcon,
  XSvgIcon,
} from './story-icons.ts';

export type CornerMenuLink = {
  readonly href: string;
  readonly label: string;
};

export type CornerSocialLink = {
  readonly id: 'github' | 'x' | 'email';
  readonly href: string;
  readonly label: string;
};

const officeNavLabelEn = {
  '/office/floor': 'Office',
  '/office/chat': 'Chat',
  '/office/projects': 'Projects',
} as const;

export function getCornerNavLinks(
  locale: 'zh' | 'en' = 'zh',
): readonly CornerMenuLink[] {
  const text = storyHudCopy(locale);
  return [
    ...officeNavItems.map((item) => ({
      href: localizePathname(item.path, locale),
      label:
        locale === 'en'
          ? officeNavLabelEn[item.path as keyof typeof officeNavLabelEn]
          : item.label,
    })),
    { href: localizePathname('/', locale), label: text.officialSite },
  ];
}

export function getCornerSocialLinks(
  locale: 'zh' | 'en' = 'zh',
): readonly CornerSocialLink[] {
  const text = storyHudCopy(locale);
  return [
    { id: 'github', href: siteIdentity.github, label: text.github },
    { id: 'x', href: siteIdentity.x, label: text.x },
    { id: 'email', href: siteIdentity.emailLink, label: text.email },
  ];
}

function renderSocialIcon(id: CornerSocialLink['id']): ReactElement {
  if (id === 'github') return GitHubSvgIcon();
  if (id === 'x') return XSvgIcon();
  return MailSvgIcon();
}

export type StoryCornerMenuProps = {
  readonly currentPath: string;
  readonly initialOpen?: boolean;
};

export function StoryCornerMenu(props: StoryCornerMenuProps): ReactElement {
  const [open, setOpen] = useState(Boolean(props.initialOpen));
  const menuId = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const prevPathRef = useRef(props.currentPath);

  useEffect(() => {
    if (prevPathRef.current !== props.currentPath) {
      prevPathRef.current = props.currentPath;
      setOpen(false);
    }
  }, [props.currentPath]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      event.preventDefault();
      event.stopPropagation();
      setOpen(false);
      buttonRef.current?.focus();
    };
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target as Node | null;
      if (target && rootRef.current?.contains(target)) return;
      setOpen(false);
    };
    document.addEventListener('keydown', onKeyDown, true);
    document.addEventListener('pointerdown', onPointerDown, true);
    return () => {
      document.removeEventListener('keydown', onKeyDown, true);
      document.removeEventListener('pointerdown', onPointerDown, true);
    };
  }, [open]);

  const locale = localeFromPathname(props.currentPath);
  const text = storyHudCopy(locale);
  const navLinks = getCornerNavLinks(locale);
  const socialLinks = getCornerSocialLinks(locale);
  const langHref =
    locale === 'en'
      ? switchLocaleHref(
          `${props.currentPath}${
            typeof window === 'undefined'
              ? ''
              : `${window.location.search}${window.location.hash}`
          }`,
        )
      : null;

  return createElement(
    'div',
    { ref: rootRef, className: 'story-menu-wrap' },
    createElement(
      'button',
      {
        ref: buttonRef,
        type: 'button',
        className: 'story-corner-btn story-menu-toggle',
        'aria-expanded': open,
        'aria-controls': menuId,
        'aria-label': open ? text.menuClose : text.menuOpen,
        title: open ? text.menuClose : text.menuOpen,
        onClick: () => setOpen((prev) => !prev),
      },
      open ? CloseIcon() : MenuIcon(),
    ),
    open
      ? createElement(
          'nav',
          {
            id: menuId,
            className: 'story-corner-menu',
            'aria-label': text.menuNavLabel,
          },
          createElement(
            'ul',
            { className: 'story-corner-menu-list' },
            ...navLinks.map((item) =>
              createElement(
                'li',
                { key: item.href },
                createElement(
                  'a',
                  {
                    href: item.href,
                    className: 'story-corner-menu-link',
                    'aria-current':
                      item.href === props.currentPath ? 'page' : undefined,
                    onClick: () => setOpen(false),
                  },
                  item.label,
                ),
              ),
            ),
            langHref
              ? createElement(
                  'li',
                  { key: langHref },
                  createElement(
                    'a',
                    {
                      href: langHref,
                      className: 'story-corner-menu-link',
                      hrefLang: 'zh-CN',
                      lang: 'zh-CN',
                      onClick: () => setOpen(false),
                    },
                    storyHudCopy('en').switchToZh,
                  ),
                )
              : null,
          ),
          createElement(
            'ul',
            { className: 'story-corner-menu-social' },
            ...socialLinks.map((item) =>
              createElement(
                'li',
                { key: item.id },
                createElement(
                  'a',
                  {
                    href: item.href,
                    className: 'story-corner-social-link',
                    'aria-label': item.label,
                    title: item.label,
                  },
                  renderSocialIcon(item.id),
                ),
              ),
            ),
          ),
        )
      : null,
  );
}
