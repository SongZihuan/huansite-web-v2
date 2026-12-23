import type { Locale } from '#/lib/locale.ts';
import { articleCopy } from './copy.ts';

/** 文章提示：人工 tips、英文 AI 翻译标注、以及未翻译兜底。 */
export function ArticleTips(props: {
  locale: Locale;
  tips?: readonly string[];
  aiTranslated?: boolean;
  untranslatedFallback?: boolean;
  chineseHref?: string;
}) {
  const copy = articleCopy(props.locale);
  const tips = props.tips?.filter((tip) => tip.trim()) ?? [];
  const showAi = props.locale === 'en' && props.aiTranslated === true;
  const showFallback = props.untranslatedFallback === true;
  if (tips.length === 0 && !showAi && !showFallback) return null;
  return (
    <div className="retro-article-tips">
      {tips.map((tip) => (
        <p key={tip} className="retro-article-tip">
          {tip}
        </p>
      ))}
      {showAi ? (
        <p className="retro-article-tip">
          {copy.aiTranslated}{' '}
          {props.chineseHref ? (
            <a href={props.chineseHref}>{copy.aiTranslatedLink}</a>
          ) : null}
        </p>
      ) : null}
      {showFallback ? (
        <p className="retro-article-tip">
          {copy.untranslated}{' '}
          {props.chineseHref ? (
            <a href={props.chineseHref}>{copy.untranslatedLink}</a>
          ) : null}
        </p>
      ) : null}
    </div>
  );
}
