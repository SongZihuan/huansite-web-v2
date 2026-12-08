import type { TocEntry } from '#/lib/post-model.ts';
import { text } from './text.ts';

function TocList(props: { entries: readonly TocEntry[]; labelledBy?: string }) {
  return (
    <ol aria-labelledby={props.labelledBy}>
      {props.entries.map((entry) => (
        <li key={entry.id}>
          <a className="article-toc-link" href={`#${entry.id}`}>
            {entry.heading}
          </a>
          {entry.children.length > 0 ? (
            <TocList entries={entry.children} />
          ) : null}
        </li>
      ))}
    </ol>
  );
}

/** 页内目录。不用 nav，全站只保留页头那一个导航地标。 */
export function ArticleToc(props: { entries: readonly TocEntry[] }) {
  if (props.entries.length === 0) return null;
  return (
    <div className="article-toc">
      <p className="article-toc-title" id="article-toc-title">
        {text.toc}
      </p>
      <TocList entries={props.entries} labelledBy="article-toc-title" />
    </div>
  );
}
