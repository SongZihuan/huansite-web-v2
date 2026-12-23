import { useEffect, useState } from 'react';
import { useLocation } from 'react-router';
import { type Locale, localizeHref } from '#/lib/locale.ts';
import { siteUiCopy } from './copy.ts';

/** 中英切换：当前语言为纯文本，另一语言是对应路径的原生链接。 */
export function LangSwitch(props: {
  locale: Locale;
  currentPath: string;
  variant: 'nav' | 'footer';
}) {
  const copy = siteUiCopy(props.locale);
  const location = useLocation();
  const [hydrated, setHydrated] = useState(false);
  useEffect(() => {
    setHydrated(true);
  }, []);
  const href = hydrated
    ? `${props.currentPath}${location.search}${location.hash}`
    : props.currentPath;
  const zhHref = localizeHref(href, 'zh');
  const enHref = localizeHref(href, 'en');
  const className =
    props.variant === 'nav' ? 'retro-lang retro-lang-nav' : 'retro-lang';
  return (
    <p className={className}>
      <span className="retro-sr-only">{copy.languageNav}</span>
      {props.locale === 'zh' ? (
        <span aria-current="true">{copy.langZh}</span>
      ) : (
        <a href={zhHref}>{copy.langZh}</a>
      )}
      <span aria-hidden="true"> / </span>
      {props.locale === 'en' ? (
        <span aria-current="true">{copy.langEn}</span>
      ) : (
        <a href={enHref}>{copy.langEn}</a>
      )}
    </p>
  );
}
