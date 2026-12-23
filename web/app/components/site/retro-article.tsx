import type { ReactNode } from 'react';
import { MarkdownView } from '#/components/article/markdown-view.tsx';
import type { Locale } from '#/lib/locale.ts';
import type { PostSection, TocEntry } from '#/lib/post-model.ts';
import { siteUiCopy } from './copy.ts';

/** 官网文章正文：导语、h2 大节与 h3 小节（div.retro-subsec 避免重名地标）。 */
export function RetroArticleBody(props: {
  slug: string;
  lead?: string;
  sections: readonly PostSection[];
}) {
  return (
    <>
      {props.lead ? (
        <MarkdownView slug={props.slug} markdown={props.lead} />
      ) : null}
      {props.sections.map((section) => (
        <section
          key={section.id}
          id={section.id}
          aria-labelledby={`${section.id}-h`}
        >
          <h2 id={`${section.id}-h`}>{section.heading}</h2>
          {section.markdown ? (
            <MarkdownView slug={props.slug} markdown={section.markdown} />
          ) : null}
          {section.subsections?.map((sub) => (
            <div key={sub.id} className="retro-subsec" id={sub.id}>
              <h3 id={`${sub.id}-h`}>{sub.heading}</h3>
              {sub.markdown ? (
                <MarkdownView slug={props.slug} markdown={sub.markdown} />
              ) : null}
            </div>
          ))}
        </section>
      ))}
    </>
  );
}

/**
 * 官网文章左侧两级目录。不用 nav 地标，保持每页仅页头一个 nav；
 * 小标题「目录」不是标题元素，用 aria-labelledby 给 aside 命名。
 */
export function RetroArticleToc(props: {
  entries: readonly TocEntry[];
  extra?: ReactNode;
  locale?: Locale;
}) {
  const text = siteUiCopy(props.locale ?? 'zh');
  return (
    <aside className="retro-left retro-toc" aria-labelledby="toc-h">
      <div id="toc-h" className="retro-box-title">
        {text.tocHeading}
      </div>
      <ol className="retro-toc-list">
        {props.entries.map((entry) => (
          <li key={entry.id}>
            <a href={`#${entry.id}`}>{entry.heading}</a>
            {entry.children.length > 0 ? (
              <ol className="retro-toc-sub">
                {entry.children.map((child) => (
                  <li key={child.id}>
                    <a href={`#${child.id}`}>{child.heading}</a>
                  </li>
                ))}
              </ol>
            ) : null}
          </li>
        ))}
      </ol>
      {props.extra}
    </aside>
  );
}
