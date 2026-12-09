import type { ContributionHeatmap } from '#/lib/contributions.ts';

/** 官网侧栏 GitHub 贡献热图：纯 CSS 网格渲染，无内联样式，格子本身对读屏隐藏。 */
export function RetroContributionHeatmap(props: {
  heatmap: ContributionHeatmap;
  ariaLabel: string;
}) {
  const { heatmap, ariaLabel } = props;

  return (
    <div className="retro-heat">
      <div className="retro-heat-frame">
        <div className="retro-heat-grid" role="img" aria-label={ariaLabel}>
          {heatmap.cells.map((cell) => (
            <span
              key={cell.key}
              className={
                cell.level === null
                  ? 'retro-heat-cell retro-heat-blank'
                  : `retro-heat-cell retro-heat-${cell.level}`
              }
              aria-hidden="true"
            />
          ))}
        </div>
      </div>
      {heatmap.rangeLabel ? (
        <p className="retro-heat-range">{heatmap.rangeLabel}</p>
      ) : null}
    </div>
  );
}
