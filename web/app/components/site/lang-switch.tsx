import { useEffect, useState } from 'react';
import { useLocation } from 'react-router';
import { type Locale, localizeHref } from '#/lib/locale.ts';
import { siteUiCopy } from './copy.ts';

/** 中英切换：当前语言为纯文本，另一语言是对应路径的原生链接。 */
export function LangSwitch(props: {
  locale: Locale;
  currentPath: string;
  variant: 'masthead' | 'footer';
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
    props.variant === 'masthead'
      ? 'retro-lang retro-lang-masthead'
      : 'retro-lang retro-lang-footer';
  return (
    <span className={className}>
      <span className="retro-sr-only">{copy.languageNav}</span>
      {props.locale === 'zh' ? (
        <span aria-current="true" lang="zh-CN">
          {copy.langZh}
        </span>
      ) : (
        <a href={zhHref} hrefLang="zh-CN" lang="zh-CN">
          {copy.langZh}
        </a>
      )}
      <span aria-hidden="true"> / </span>
      {props.locale === 'en' ? (
        <span aria-current="true" lang="en">
          {copy.langEn}
        </span>
      ) : (
        <a href={enHref} hrefLang="en" lang="en">
          {copy.langEn}
        </a>
      )}
    </span>
  );
}
