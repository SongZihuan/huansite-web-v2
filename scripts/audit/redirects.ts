/**
 * 依赖输入：web/public/_redirects 的文本、构建产物里的同名文件、wrangler.jsonc 的 run_worker_first。
 * 目标输出：规则解析与语法问题列表；按 Workers Static Assets 的匹配方式算出某个地址的去向
 *   （交给 Worker、301 到哪里、或不跳转），供审计与 tests/redirects.test.ts 使用。
 * 任务边界：纯函数，不读文件、不发请求。只覆盖本站用到的语法：静态路径与 `:name`
 *   占位符（匹配一级路径）与末尾 `*` 通配，不实现跨域名规则与 200 改写。
 *   规范地址跳转用 301；`/en/office` 与 `/en/office/*` 用 302。
 */

export type RedirectRule = {
  readonly from: string;
  readonly to: string;
  readonly status: number;
  readonly line: number;
};

/** Cloudflare 对 _redirects 的上限：占位符规则最多 100 条。 */
const MAX_DYNAMIC_RULES = 100;
const PERMANENT = 301;
const TEMPORARY = 302;
const PLACEHOLDER = /:([A-Za-z]\w*)/g;

function isDynamic(from: string): boolean {
  return from.includes('*') || /:[A-Za-z]/.test(from);
}

/** 单行解析：空行与 # 开头的行返回 undefined，其余必须是「来源 目标 状态码」三列。 */
function parseLine(
  raw: string,
  line: number,
): RedirectRule | string | undefined {
  const trimmed = raw.trim();
  if (trimmed === '' || trimmed.startsWith('#')) return undefined;
  const tokens = trimmed.split(/\s+/);
  if (tokens.length !== 3) {
    return `_redirects 第 ${line} 行应为「来源 目标 状态码」三列`;
  }
  const [from = '', to = '', statusText = ''] = tokens;
  return { from, to, status: Number(statusText), line };
}

/** 单条规则自身的问题：站内路径、301 或 302。 */
function ruleProblems(rule: RedirectRule): string[] {
  const problems: string[] = [];
  if (!rule.from.startsWith('/') || !rule.to.startsWith('/')) {
    problems.push(`_redirects 第 ${rule.line} 行的来源和目标都应是站内路径`);
  }
  if (rule.status !== PERMANENT && rule.status !== TEMPORARY) {
    problems.push(
      `_redirects 第 ${rule.line} 行状态码是 ${rule.status}，应为 301 或 302`,
    );
  }
  return problems;
}

/** 规则之间的问题：来源不重复、静态规则在占位符规则之前、占位符规则不超过上限。 */
function orderProblems(rules: readonly RedirectRule[]): string[] {
  const problems: string[] = [];
  const seen = new Set<string>();
  let dynamicCount = 0;
  for (const rule of rules) {
    if (seen.has(rule.from)) {
      problems.push(`_redirects 第 ${rule.line} 行重复来源 ${rule.from}`);
    }
    seen.add(rule.from);
    if (isDynamic(rule.from)) dynamicCount += 1;
    else if (dynamicCount > 0) {
      problems.push(
        `_redirects 第 ${rule.line} 行的静态规则应写在占位符规则之前`,
      );
    }
  }
  if (dynamicCount > MAX_DYNAMIC_RULES) {
    problems.push(`_redirects 占位符规则 ${dynamicCount} 条，超过 100 条上限`);
  }
  return problems;
}

/** 逐行解析 _redirects，返回规则与全部语法问题。 */
export function parseRedirects(text: string): {
  rules: RedirectRule[];
  problems: string[];
} {
  const rules: RedirectRule[] = [];
  const problems: string[] = [];
  text.split('\n').forEach((raw, index) => {
    const parsed = parseLine(raw, index + 1);
    if (typeof parsed === 'string') problems.push(parsed);
    else if (parsed) rules.push(parsed);
  });
  problems.push(...rules.flatMap(ruleProblems), ...orderProblems(rules));
  return { rules, problems };
}

function ruleRegExp(from: string): RegExp {
  if (from.endsWith('/*')) {
    const prefix = from.slice(0, -1).replace(/[-/\\^$+?.()|[\]{}]/g, '\\$&');
    return new RegExp(`^${prefix}.*$`);
  }
  const escaped = from.replace(/[-/\\^$+?.()|[\]{}]/g, '\\$&');
  return new RegExp(`^${escaped.replace(PLACEHOLDER, '(?<$1>[^/]+)')}$`);
}

function matchRule(
  rules: readonly RedirectRule[],
  pathname: string,
): { rule: RedirectRule; groups: Record<string, string> } | undefined {
  const exact = rules.find((rule) => rule.from === pathname);
  if (exact) return { rule: exact, groups: {} };
  for (const rule of rules) {
    if (!isDynamic(rule.from)) continue;
    const match = ruleRegExp(rule.from).exec(pathname);
    if (match) return { rule, groups: match.groups ?? {} };
  }
  return undefined;
}

/** run_worker_first 的模式：结尾 `/*` 匹配该前缀下的任意路径（含前缀本身加斜杠）。 */
function workerFirst(patterns: readonly string[], pathname: string): boolean {
  return patterns.some((pattern) =>
    pattern.endsWith('/*')
      ? pathname.startsWith(pattern.slice(0, -1))
      : pathname === pattern,
  );
}

export type RedirectOutcome =
  | { kind: 'worker' }
  | { kind: 'redirect'; status: number; location: string }
  | { kind: 'none' };

/**
 * 一个请求地址（可带查询参数）的去向：命中 run_worker_first 的交给 Worker，
 * 否则按 _redirects 匹配；目标不带查询参数时沿用原请求的查询参数。
 */
export function redirectOutcome(
  rules: readonly RedirectRule[],
  runWorkerFirst: readonly string[],
  url: string,
): RedirectOutcome {
  const parsed = new URL(url, 'https://example.invalid');
  if (workerFirst(runWorkerFirst, parsed.pathname)) return { kind: 'worker' };
  const hit = matchRule(rules, parsed.pathname);
  if (!hit) return { kind: 'none' };
  let target = hit.rule.to;
  for (const [name, value] of Object.entries(hit.groups)) {
    target = target.replaceAll(`:${name}`, value);
  }
  const location = target.includes('?') ? target : `${target}${parsed.search}`;
  return { kind: 'redirect', status: hit.rule.status, location };
}

/** 构建产物里的 _redirects 必须存在，且与 web/public/_redirects 逐字节相同。 */
export function builtRedirectsProblems(
  source: string,
  built: string | undefined,
): string[] {
  if (built === undefined) return ['构建产物缺少 _redirects'];
  if (built !== source)
    return ['构建产物的 _redirects 与 web/public/_redirects 不一致'];
  return [];
}
