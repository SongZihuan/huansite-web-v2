/**
 * 依赖输入：视口宽高（像素）与是否紧凑模式标志。
 * 目标输出：3D 副屏（SYSTEM TELEMETRY）在桌面端与手机窄屏下的排版与字号参数。
 * 任务边界：纯数值计算，不依赖 Canvas、DOM 或 Three.js；用于在 390×844 等窄屏放大账号、日期与星期轴字号。
 */

export const SIDE_SCREEN_COMPACT_MAX_WIDTH = 640;
export const SIDE_SCREEN_COMPACT_MAX_ASPECT = 0.85;

export type SideScreenLayoutSpec = {
  readonly compact: boolean;
  readonly headerHeight: number;
  readonly titleSize: number;
  readonly showHeaderBadge: boolean;
  readonly followersCardY: number;
  readonly followersCardH: number;
  readonly cardLabelSize: number;
  readonly handleSize: number;
  readonly followersCountSize: number;
  readonly dateSize: number;
  readonly contribCardY: number;
  readonly contribCardH: number;
  readonly contribTotalSize: number;
  readonly contribUnitSize: number;
  readonly showWindowLabel: boolean;
  readonly showLegend: boolean;
  readonly heatmapBands: 1 | 2;
  readonly heatmapCols: number;
  readonly cellSize: number;
  readonly cellGap: number;
  readonly gridX: number;
  readonly rangeSize: number;
  readonly weekdaySize: number;
};

/** 手机或窄竖屏视口下启用放大字号的紧凑布局，保证 390×844 下可读。 */
export function isCompactSideScreen(
  viewportWidth: number,
  viewportHeight: number,
): boolean {
  if (!Number.isFinite(viewportWidth) || viewportWidth <= 0) return false;
  const safeH =
    Number.isFinite(viewportHeight) && viewportHeight > 0
      ? viewportHeight
      : 900;
  return (
    viewportWidth <= SIDE_SCREEN_COMPACT_MAX_WIDTH ||
    viewportWidth / safeH < SIDE_SCREEN_COMPACT_MAX_ASPECT
  );
}

/** 按是否紧凑模式返回 480×760 副屏画布的字号与热力图排版参数。 */
export function sideScreenLayout(compact: boolean): SideScreenLayoutSpec {
  if (compact) {
    return {
      compact: true,
      headerHeight: 56,
      titleSize: 24,
      showHeaderBadge: false,
      followersCardY: 68,
      followersCardH: 196,
      cardLabelSize: 24,
      handleSize: 26,
      followersCountSize: 76,
      dateSize: 26,
      contribCardY: 278,
      contribCardH: 462,
      contribTotalSize: 56,
      contribUnitSize: 23,
      showWindowLabel: false,
      showLegend: false,
      heatmapBands: 1,
      heatmapCols: 11,
      cellSize: 27,
      cellGap: 5,
      gridX: 86,
      rangeSize: 24,
      weekdaySize: 28,
    };
  }
  return {
    compact: false,
    headerHeight: 44,
    titleSize: 15,
    showHeaderBadge: true,
    followersCardY: 56,
    followersCardH: 122,
    cardLabelSize: 18,
    handleSize: 16,
    followersCountSize: 64,
    dateSize: 15,
    contribCardY: 192,
    contribCardH: 552,
    contribTotalSize: 42,
    contribUnitSize: 15,
    showWindowLabel: true,
    showLegend: true,
    heatmapBands: 2,
    heatmapCols: 13,
    cellSize: 22,
    cellGap: 5,
    gridX: 88,
    rangeSize: 14,
    weekdaySize: 14,
  };
}
