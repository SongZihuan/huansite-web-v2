/**
 * 依赖输入：ISO 时间字符串、Date 对象或构建期注入的 __BUILD_DATE__。
 * 目标输出：按 Asia/Shanghai 时区计算的 YYYY-MM-DD、中文日期（YYYY 年 M 月 D 日）、
 *   页脚版权年份区间，以及构建日期常量 BUILD_DATE。
 * 任务边界：只做纯日期解析与格式化，不访问 DOM、不读写文件。
 */

declare const __BUILD_DATE__: string | undefined;

export const SHANGHAI_TIME_ZONE = 'Asia/Shanghai';
export const COPYRIGHT_START_YEAR = 2025;

export type DateParts = {
  readonly year: number;
  readonly month: number;
  readonly day: number;
};

const ISO_DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

const shanghaiPartsFormatter = new Intl.DateTimeFormat('en-US', {
  timeZone: SHANGHAI_TIME_ZONE,
  year: 'numeric',
  month: 'numeric',
  day: 'numeric',
});

function parsePlainDate(value: string): DateParts | null {
  const match = ISO_DATE_RE.exec(value);
  if (!match?.[1] || !match[2] || !match[3]) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const check = new Date(Date.UTC(year, month - 1, day));
  const valid =
    check.getUTCFullYear() === year &&
    check.getUTCMonth() + 1 === month &&
    check.getUTCDate() === day;
  return valid ? { year, month, day } : null;
}

function toEpochMs(input: string | Date | number): number {
  if (input instanceof Date) return input.getTime();
  if (typeof input === 'number') return input;
  return Date.parse(input);
}

function partsFromEpochMs(ms: number): DateParts | null {
  if (Number.isNaN(ms)) return null;
  const values = new Map<string, number>();
  for (const part of shanghaiPartsFormatter.formatToParts(new Date(ms))) {
    if (part.type === 'year' || part.type === 'month' || part.type === 'day') {
      values.set(part.type, Number(part.value));
    }
  }
  const year = values.get('year');
  const month = values.get('month');
  const day = values.get('day');
  return year && month && day ? { year, month, day } : null;
}

/** 将时间戳或 YYYY-MM-DD 解析为 Asia/Shanghai 时区的年月日，无效返回 null。 */
export function shanghaiDateParts(
  input: string | Date | number | null | undefined,
): DateParts | null {
  if (input == null) return null;
  if (typeof input === 'string') {
    const trimmed = input.trim();
    if (!trimmed) return null;
    if (ISO_DATE_RE.test(trimmed)) return parsePlainDate(trimmed);
  }
  return partsFromEpochMs(toEpochMs(input));
}

/** 转为 Asia/Shanghai 时区的 YYYY-MM-DD，无效返回 null。 */
export function formatShanghaiIsoDate(
  input: string | Date | number | null | undefined,
): string | null {
  const parts = shanghaiDateParts(input);
  if (!parts) return null;
  return `${String(parts.year).padStart(4, '0')}-${String(parts.month).padStart(2, '0')}-${String(parts.day).padStart(2, '0')}`;
}

/** 转为中文日期「YYYY 年 M 月 D 日」（月、日不补零），无效返回 null。 */
export function formatChineseDate(
  input: string | Date | number | null | undefined,
): string | null {
  const parts = shanghaiDateParts(input);
  if (!parts) return null;
  return `${parts.year} 年 ${parts.month} 月 ${parts.day} 日`;
}

/** 根据构建日期生成版权年份区间（如「2025 - 2026」；早于或等于起始年时只输出起始年）。 */
export function formatCopyrightYears(
  buildDate: string | Date | number,
  startYear = COPYRIGHT_START_YEAR,
): string {
  const parts = shanghaiDateParts(buildDate);
  const endYear = parts?.year ?? startYear;
  if (endYear <= startYear) return String(startYear);
  return `${startYear} - ${endYear}`;
}

/** 读取构建期注入的 Asia/Shanghai 日期，未注入时按当前时间计算。 */
export function resolveBuildDate(
  injected: string | undefined = typeof __BUILD_DATE__ === 'string'
    ? __BUILD_DATE__
    : undefined,
  now: Date = new Date(),
): string {
  const parsedInjected = formatShanghaiIsoDate(injected);
  if (parsedInjected) return parsedInjected;
  return formatShanghaiIsoDate(now) ?? '2026-01-01';
}

export const BUILD_DATE: string = resolveBuildDate();
