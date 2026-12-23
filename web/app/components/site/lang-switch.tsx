import { useEffect, useState } from 'react';
import { useLocation } from 'react-router';
import { type Locale, localizeHref } from '#/lib/locale.ts';
import { siteUiCopy } from './copy.ts';

function useLangHrefs(currentPath: string): { zhHref: string; enHref: string } {
  const location = useLocation();
  const [hydrated, setHydrated] = useState(false);
  useEffect(() => {
    setHydrated(true);
  }, []);
  const href = hydrated
    ? `${currentPath}${location.search}${location.hash}`
    : currentPath;
  return {
    zhHref: localizeHref(href, 'zh'),
    enHref: localizeHref(href, 'en'),
  };
}

function MastheadLangSwitch(props: { locale: Locale; currentPath: string }) {
  const copy = siteUiCopy(props.locale);
  const { zhHref, enHref } = useLangHrefs(props.currentPath);
  const toEnglish = props.locale === 'zh';
  return (
    <a
      className="retro-lang retro-lang-masthead"
      href={toEnglish ? enHref : zhHref}
      hrefLang={toEnglish ? 'en' : 'zh-CN'}
    >
      <span lang={toEnglish ? 'en' : 'zh-CN'}>
        {toEnglish ? copy.langEn : copy.langZh}
      </span>
      <span className="retro-sr-only">
        {toEnglish ? copy.switchToEn : copy.switchToZh}
      </span>
    </a>
  );
}

function FooterLangSwitch(props: { locale: Locale; currentPath: string }) {
  const copy = siteUiCopy(props.locale);
  const { zhHref, enHref } = useLangHrefs(props.currentPath);
  return (
    <span className="retro-lang retro-lang-footer">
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

/** 中英切换：品牌栏只显示目标语言入口；页脚当前语言为纯文本，另一语言是链接。 */
export function LangSwitch(props: {
  locale: Locale;
  currentPath: string;
  variant: 'masthead' | 'footer';
}) {
  if (props.variant === 'masthead') {
    return (
      <MastheadLangSwitch
        locale={props.locale}
        currentPath={props.currentPath}
      />
    );
  }
  return (
    <FooterLangSwitch locale={props.locale} currentPath={props.currentPath} />
  );
}
