import type { Contributions } from '#/lib/github-data.ts';
import { ContributionHeatmap } from './heatmap.tsx';
import { text } from './text.ts';

export type FollowerBadge = {
  readonly href: string;
  readonly count: number;
};

/** 活动面板：近一年 GitHub 贡献热力图与文字摘要，可带 X 粉丝数。 */
export function ActivityPanel(props: {
  title: string;
  totalPrefix: string;
  totalSuffix: string;
  emptyText: string;
  profileHref: string;
  profileLabel: string;
  contributions: Contributions | null;
  followers: FollowerBadge | null;
}) {
  const { contributions } = props;
  return (
    <section
      className="toy-panel toy-panel--warm"
      aria-labelledby="activity-title"
    >
      <div className="section-head">
        <h2 id="activity-title">{props.title}</h2>
        {props.followers ? (
          <a className="toy-pill-link" href={props.followers.href}>
            {text.xFollowers} <strong>{props.followers.count}</strong>
          </a>
        ) : null}
      </div>
      {contributions ? (
        <>
          <p className="activity-total">
            {props.totalPrefix}
            <strong>{contributions.total}</strong>
            {props.totalSuffix}
          </p>
          <ContributionHeatmap days={contributions.days} />
        </>
      ) : (
        <p>{props.emptyText}</p>
      )}
      <p className="activity-profile">
        <a href={props.profileHref}>{props.profileLabel}</a>
      </p>
    </section>
  );
}
