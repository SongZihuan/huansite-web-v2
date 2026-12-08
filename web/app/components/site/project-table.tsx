import {
  type CatalogCategorySummary,
  type CatalogItem,
  categoryAnchorId,
  formatDate,
  projectAnchorId,
} from '#/lib/catalog.ts';
import { text } from './text.ts';

/** 开源项目页：分类跳转条与下载中心式表格。无 JS 即可锚点定位和浏览全部项目。 */
export function RetroProjectTable(props: {
  items: readonly CatalogItem[];
  categories: readonly CatalogCategorySummary[];
  captionPrefix: string;
  footnote: string;
}) {
  const firstRepoByCategory = new Map<string, string>(
    props.categories.map((cat) => [cat.firstRepo, cat.category]),
  );

  return (
    <>
      <div className="retro-catbar">
        <span className="retro-catbar-label">{text.catJumpLabel}</span>
        <ul>
          {props.categories.map((cat) => (
            <li key={cat.category}>
              <a href={`#${categoryAnchorId(cat.category)}`}>{cat.category}</a>{' '}
              <span className="retro-count">（{cat.count}）</span>
            </li>
          ))}
        </ul>
      </div>

      <table className="retro-dl">
        <caption className="retro-sr-only">
          {props.captionPrefix}
          {props.items.length}
          {text.tableCaptionSuffix}
        </caption>
        <thead>
          <tr>
            <th scope="col" className="retro-num">
              {text.colIndex}
            </th>
            <th scope="col">{text.colName}</th>
            <th scope="col">{text.colSummary}</th>
            <th scope="col">{text.colCategory}</th>
            <th scope="col">{text.colLanguage}</th>
            <th scope="col">{text.colDate}</th>
            <th scope="col">{text.colGithub}</th>
          </tr>
        </thead>
        <tbody>
          {props.items.map((item, index) => {
            const anchorCategory = firstRepoByCategory.get(item.repo);
            const date = formatDate(item.committedAt);
            return (
              <tr key={item.id} id={projectAnchorId(item.repo)}>
                <td className="retro-num" data-label={text.colIndex}>
                  {anchorCategory ? (
                    <span
                      className="retro-cat-anchor"
                      id={categoryAnchorId(anchorCategory)}
                    />
                  ) : null}
                  {index + 1}
                </td>
                <th
                  scope="row"
                  className="retro-pname"
                  data-label={text.colName}
                >
                  <a href={item.url}>{item.name}</a>
                  <span className="retro-repo">{item.repo}</span>
                </th>
                <td className="retro-psum" data-label={text.colSummary}>
                  {item.description}
                </td>
                <td data-label={text.colCategory}>{item.category}</td>
                <td data-label={text.colLanguage}>
                  {item.language ?? text.unknownValue}
                </td>
                <td className="retro-date" data-label={text.colDate}>
                  {date ? (
                    <time dateTime={date}>{date}</time>
                  ) : (
                    text.unknownValue
                  )}
                </td>
                <td className="retro-gh" data-label={text.colGithub}>
                  <a href={item.url}>
                    {text.colGithub} <span aria-hidden="true">↗</span>
                    <span className="retro-sr-only">：{item.name}</span>
                  </a>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <p className="retro-footnote">{props.footnote}</p>
    </>
  );
}
