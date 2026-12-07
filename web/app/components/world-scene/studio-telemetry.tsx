/**
 * 依赖输入：GitHub 贡献日历与 X 粉丝数（均可为 null）。
 * 目标输出：静态封面上与 3D 副屏同款的遥测面板（粉丝数、近一年贡献总数、近 26 周热力图），
 * 以及 3D 舞台上只给读屏的同内容文字摘要。
 * 任务边界：只做 HTML 呈现，不读取数据文件；热力图格子对读屏隐藏，数字以文字给出。
 */
import type { StudioTelemetry } from '#/components/studio-scene/index.ts';
import {
  heatLevel,
  maxCountInWeeks,
  RECENT_HEAT_WEEKS,
  recentContributionWeeks,
  weekRangeLabel,
} from '#/lib/contributions.ts';
import type { Contributions } from '#/lib/github-data.ts';
import type { XFollowers } from '#/lib/social.ts';
import { text } from './text.ts';

const LEGEND_LEVELS = [0, 1, 2, 3, 4] as const;

function formatCount(value: number): string {
  return value.toLocaleString('en-US');
}

function FollowersLine(props: { followers: XFollowers | null }) {
  const { followers } = props;
  if (!followers) return <>{text.telemetry.followersEmpty}</>;
  return (
    <>
      {text.telemetry.followersLabel}{' '}
      <strong className="telemetry-figure">
        {formatCount(followers.followers)}
      </strong>
    </>
  );
}

function ContributionsLine(props: { contributions: Contributions | null }) {
  const { contributions } = props;
  if (!contributions) return <>{text.telemetry.contributionsEmpty}</>;
  return (
    <>
      {text.telemetry.contributionsPrefix}{' '}
      <strong className="telemetry-figure">
        {formatCount(contributions.total)}
      </strong>{' '}
      {text.telemetry.contributionsSuffix}
    </>
  );
}

function TelemetryHeatmap(props: { contributions: Contributions }) {
  const weeks = recentContributionWeeks(
    props.contributions.days,
    RECENT_HEAT_WEEKS,
  );
  const peak = maxCountInWeeks(weeks);
  return (
    <div className="telemetry-heatmap" aria-hidden="true">
      <div className="telemetry-heatmap-head">
        <span>{weekRangeLabel(weeks)}</span>
        <span className="telemetry-legend">
          {text.telemetry.heatLess}
          {LEGEND_LEVELS.map((level) => (
            <span
              key={level}
              className={`telemetry-cell telemetry-cell--${level}`}
            />
          ))}
          {text.telemetry.heatMore}
        </span>
      </div>
      <div className="telemetry-grid">
        {weeks.map((week) => (
          <div key={week.key} className="telemetry-week">
            {week.slots.map((slot) => (
              <span
                key={slot.key}
                className={
                  slot.day
                    ? `telemetry-cell telemetry-cell--${heatLevel(slot.day.count, peak)}`
                    : 'telemetry-cell telemetry-cell--blank'
                }
              />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

/** 静态封面上的遥测面板：可见文字给出两项数字，热力图是装饰。 */
export function TelemetryPanel(props: { data: StudioTelemetry }) {
  const { contributions, xFollowers } = props.data;
  return (
    <section className="telemetry-panel" aria-labelledby="telemetry-title">
      <h2 id="telemetry-title" className="telemetry-title">
        {text.telemetry.title}
      </h2>
      <p className="telemetry-line">
        <FollowersLine followers={xFollowers} />
      </p>
      <p className="telemetry-line">
        <ContributionsLine contributions={contributions} />
      </p>
      {contributions ? (
        <TelemetryHeatmap contributions={contributions} />
      ) : null}
    </section>
  );
}

/** 3D 舞台上的读屏摘要：与副屏画面同一份数据，视觉隐藏。 */
export function TelemetrySummary(props: { data: StudioTelemetry }) {
  return (
    <div className="sr-only">
      <p>
        <FollowersLine followers={props.data.xFollowers} />
      </p>
      <p>
        <ContributionsLine contributions={props.data.contributions} />
      </p>
    </div>
  );
}
