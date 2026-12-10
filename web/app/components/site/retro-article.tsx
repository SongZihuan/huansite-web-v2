import type { ArticleBlock, PostSection, TocEntry } from '#/lib/post-model.ts';
import { text } from './text.ts';

function RetroBlocks(props: { blocks: readonly ArticleBlock[] }) {
  return (
    <>
      {props.blocks.map((block) => {
        if (block.type === 'paragraph') {
          return <p key={`p:${block.text}`}>{block.text}</p>;
        }
        const ListTag = block.ordered ? 'ol' : 'ul';
        return (
          <ListTag key={`list:${block.items.join('\n')}`}>
            {block.items.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ListTag>
        );
      })}
    </>
  );
}

/** 官网文章正文：导语、h2 大节与 h3 小节（div.retro-subsec 避免重名地标）。 */
export function RetroArticleBody(props: {
  lead?: readonly ArticleBlock[];
  sections: readonly PostSection[];
}) {
  return (
    <>
      {props.lead ? <RetroBlocks blocks={props.lead} /> : null}
      {props.sections.map((section) => (
        <section
          key={section.id}
          id={section.id}
          aria-labelledby={`${section.id}-h`}
        >
          <h2 id={`${section.id}-h`}>{section.heading}</h2>
          <RetroBlocks blocks={section.blocks} />
          {section.subsections?.map((sub) => (
            <div key={sub.id} className="retro-subsec" id={sub.id}>
              <h3 id={`${sub.id}-h`}>{sub.heading}</h3>
              <RetroBlocks blocks={sub.blocks} />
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
export function RetroArticleToc(props: { entries: readonly TocEntry[] }) {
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
    </aside>
  );
}
