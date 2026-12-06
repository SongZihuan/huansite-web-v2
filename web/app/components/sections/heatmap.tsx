import type { CSSProperties } from 'react';
import { contributionWeeks, heatLevel, maxCount } from '#/lib/contributions.ts';
import type { ContributionDay } from '#/lib/github-data.ts';
import { text } from './text.ts';

/** 窄屏只显示最近这么多周。 */
const RECENT_WEEKS = 26;

/** 玩具积木热力图。图形本身对读屏隐藏，文字摘要由调用方给出。 */
export function ContributionHeatmap(props: {
  days: readonly ContributionDay[];
}) {
  const weeks = contributionWeeks(props.days);
  const max = maxCount(props.days);
  const olderBefore = Math.max(0, weeks.length - RECENT_WEEKS);
  const style = {
    '--heat-weeks': weeks.length,
    '--heat-recent': weeks.length - olderBefore,
  } as CSSProperties;
  return (
    <div className="heatmap-wrap" aria-hidden="true">
      <div className="heatmap" style={style}>
        {weeks.map((week, index) => (
          <div
            key={week.key}
            className={
              index < olderBefore ? 'heat-week heat-week--older' : 'heat-week'
            }
          >
            {week.slots.map((slot) =>
              slot.day ? (
                <span
                  key={slot.key}
                  className={`heat-cell heat-cell--${heatLevel(slot.day.count, max)}`}
                  title={`${slot.day.date}：${slot.day.count}${text.heatDayUnit}`}
                />
              ) : (
                <span key={slot.key} className="heat-cell heat-cell--blank" />
              ),
            )}
          </div>
        ))}
      </div>
      <div className="heat-legend">
        <span>{text.heatLess}</span>
        {([0, 1, 2, 3, 4] as const).map((level) => (
          <span key={level} className={`heat-cell heat-cell--${level}`} />
        ))}
        <span>{text.heatMore}</span>
      </div>
    </div>
  );
}
