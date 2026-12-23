/**
 * 依赖输入：从渲染后页面读出的 title、meta、h1 与 h2 信息，以及每页的检查口径（是否可收录、是否文章页、
 *   h1 是否必须视觉可见）。
 * 目标输出：显示宽度计算与逐条 SEO/标题层级规则判断，返回带页面与规则名的失败和警告文字。
 * 任务边界：纯函数，不启动浏览器、不发请求。规则的约定值（robots 全值、author）由调用方传入。
 */

/** title 的显示宽度上限。 */
export const MAX_TITLE_WIDTH = 60;
/** meta description 的显示宽度上限。 */
export const MAX_DESCRIPTION_WIDTH = 160;
/** h2 的字符数上限。 */
export const MAX_H2_CHARS = 20;
/** 视觉可见的 h1 包围盒宽高都要大于这个像素数（排除 1px 视觉隐藏）。 */
export const MIN_VISIBLE_BOX_PX = 2;

const FORBIDDEN_SEPARATORS = ['·', '|'] as const;

/** 汉字（含扩展区与兼容区）、假名、CJK 标点与全角符号。 */
const WIDE_CHAR =
  /[ᄀ-ᅟ⺀-〾぀-㏿㐀-䶿一-鿿ꥠ-꥿가-힣豈-﫿︰-﹏！-｠￠-￦\u{20000}-\u{3fffd}]/u;

/** 显示宽度：汉字和全角标点算 2，其余算 1。 */
export function displayWidth(text: string): number {
  let width = 0;
  for (const char of text) width += WIDE_CHAR.test(char) ? 2 : 1;
  return width;
}

/** 字符数（按 Unicode 码点计）。 */
export function charCount(text: string): number {
  return [...text].length;
}

export type RenderedMeta = {
  /** meta 的 name 或 property。 */
  readonly key: string;
  readonly content: string;
};

export type RenderedH1 = {
  readonly text: string;
  /** 不在 aria-hidden、inert、hidden、display:none、visibility:hidden 里。 */
  readonly accessible: boolean;
  readonly width: number;
  readonly height: number;
};

export type RenderedH2 = {
  readonly text: string;
  /** 是否在 article 元素里（文章正文）。 */
  readonly inArticle: boolean;
};

export type RenderedHreflang = {
  readonly hrefLang: string;
  readonly href: string;
};

export type RenderedPage = {
  /** 失败信息里的页面标识，例如「/about（运行后）」。 */
  readonly label: string;
  readonly title: string;
  readonly metas: readonly RenderedMeta[];
  readonly h1s: readonly RenderedH1[];
  readonly h2s: readonly RenderedH2[];
  readonly lang?: string;
  readonly canonical?: string;
  readonly hreflangs?: readonly RenderedHreflang[];
};

export type PageRules = {
  /** 可收录页要有唯一的完整 robots；否则要有唯一的 noindex。 */
  readonly indexable: boolean;
  /** 文章页要有 article:published_time 与 article:modified_time。 */
  readonly article: boolean;
  /** 官网（非 3D）页面的 h1 还必须视觉可见。 */
  readonly visibleH1: boolean;
  /** 期望的 html lang。 */
  readonly lang?: 'en' | 'zh-CN';
  /** pair：zh-CN/en/x-default；zh-only：不出现 en；none：不检查。 */
  readonly hreflang?: 'pair' | 'zh-only' | 'none';
  /** 期望的 canonical 绝对地址。 */
  readonly canonical?: string;
  /** 缺译英文文章使用 noindex, follow。 */
  readonly noindexFollow?: boolean;
  /** 英文页 h2 上限，缺省用 MAX_H2_CHARS。 */
  readonly maxH2Chars?: number;
  /** 覆盖默认 author。 */
  readonly author?: string;
};

export type RuleValues = {
  readonly indexRobots: string;
  readonly noindexRobots: string;
  readonly noindexFollowRobots?: string;
  readonly author: string;
};

export type RuleResult = {
  readonly failures: string[];
  readonly warnings: string[];
};

function metaValues(page: RenderedPage, key: string): string[] {
  return page.metas
    .filter((meta) => meta.key === key)
    .map((meta) => meta.content);
}

export function h1Problems(page: RenderedPage, rules: PageRules): string[] {
  const at = `${page.label} [h1]`;
  if (page.h1s.length !== 1) {
    return [`${at} 应恰好一个 h1，实际 ${page.h1s.length} 个`];
  }
  const [h1] = page.h1s;
  if (!h1) return [];
  const problems: string[] = [];
  if (!h1.accessible) {
    problems.push(
      `${at} h1「${h1.text}」对读屏不可见（在 aria-hidden/inert/hidden/display:none/visibility:hidden 里）`,
    );
  }
  if (
    rules.visibleH1 &&
    (h1.width <= MIN_VISIBLE_BOX_PX || h1.height <= MIN_VISIBLE_BOX_PX)
  ) {
    problems.push(
      `${at} h1「${h1.text}」不是视觉可见（包围盒 ${h1.width}×${h1.height}）`,
    );
  }
  return problems;
}

/** 文章正文（article 内）的超长 h2 来自文章内容，只警告；其余超长 h2 失败。 */
export function h2Problems(
  page: RenderedPage,
  maxChars: number = MAX_H2_CHARS,
): RuleResult {
  const failures: string[] = [];
  const warnings: string[] = [];
  for (const h2 of page.h2s) {
    const count = charCount(h2.text);
    if (count <= maxChars) continue;
    const message = `${page.label} [h2 长度] 「${h2.text}」${count} 字，超过 ${maxChars}`;
    if (h2.inArticle) warnings.push(`${message}（文章正文，只警告）`);
    else failures.push(message);
  }
  return { failures, warnings };
}

export function lengthProblems(page: RenderedPage): string[] {
  const problems: string[] = [];
  const titleWidth = displayWidth(page.title);
  if (titleWidth > MAX_TITLE_WIDTH) {
    problems.push(
      `${page.label} [title 宽度] 显示宽度 ${titleWidth}，超过 ${MAX_TITLE_WIDTH}`,
    );
  }
  for (const description of metaValues(page, 'description')) {
    const width = displayWidth(description);
    if (width > MAX_DESCRIPTION_WIDTH) {
      problems.push(
        `${page.label} [description 宽度] 显示宽度 ${width}，超过 ${MAX_DESCRIPTION_WIDTH}`,
      );
    }
  }
  return problems;
}

/** title、meta description、og:*、twitter:* 不得出现「·」或「|」。 */
export function separatorProblems(page: RenderedPage): string[] {
  const fields = [
    { key: 'title', content: page.title },
    ...page.metas.filter(
      (meta) =>
        meta.key === 'description' ||
        meta.key.startsWith('og:') ||
        meta.key.startsWith('twitter:'),
    ),
  ];
  const problems: string[] = [];
  for (const field of fields) {
    for (const separator of FORBIDDEN_SEPARATORS) {
      if (field.content.includes(separator)) {
        problems.push(
          `${page.label} [分隔符] ${field.key} 含「${separator}」：${field.content}`,
        );
      }
    }
  }
  return problems;
}

export function robotsProblems(
  page: RenderedPage,
  rules: PageRules,
  values: RuleValues,
): string[] {
  const robots = metaValues(page, 'robots');
  const expected = rules.indexable
    ? values.indexRobots
    : rules.noindexFollow
      ? (values.noindexFollowRobots ?? values.noindexRobots)
      : values.noindexRobots;
  if (robots.length !== 1) {
    return [
      `${page.label} [robots] 应恰好一个 robots meta，实际 ${robots.length} 个`,
    ];
  }
  if (robots[0] !== expected) {
    return [`${page.label} [robots] 值是「${robots[0]}」，应为「${expected}」`];
  }
  return [];
}

export function authorProblems(
  page: RenderedPage,
  rules: PageRules,
  values: RuleValues,
): string[] {
  const problems: string[] = [];
  const expectedAuthor = rules.author ?? values.author;
  const authors = metaValues(page, 'author');
  if (authors.length !== 1 || authors[0] !== expectedAuthor) {
    problems.push(
      `${page.label} [author] 应有一个 meta author「${expectedAuthor}」，实际 ${JSON.stringify(authors)}`,
    );
  }
  if (rules.article) {
    for (const key of ['article:published_time', 'article:modified_time']) {
      const found = metaValues(page, key);
      if (found.length !== 1 || !found[0]) {
        problems.push(`${page.label} [文章日期] 缺少 ${key}`);
      }
    }
  }
  return problems;
}

export function langProblems(page: RenderedPage, rules: PageRules): string[] {
  if (!rules.lang) return [];
  if (page.lang === rules.lang) return [];
  return [
    `${page.label} [lang] 是「${page.lang ?? ''}」，应为「${rules.lang}」`,
  ];
}

export function canonicalProblems(
  page: RenderedPage,
  rules: PageRules,
): string[] {
  if (!rules.canonical) return [];
  if (page.canonical === rules.canonical) return [];
  return [
    `${page.label} [canonical] 是「${page.canonical ?? ''}」，应为「${rules.canonical}」`,
  ];
}

export function hreflangProblems(
  page: RenderedPage,
  rules: PageRules,
): string[] {
  if (!rules.hreflang || rules.hreflang === 'none') return [];
  const links = page.hreflangs ?? [];
  const langs = links.map((link) => link.hrefLang);
  if (rules.hreflang === 'zh-only') {
    return langs.includes('en') ? [`${page.label} [hreflang] 不应输出 en`] : [];
  }
  const missing = ['zh-CN', 'en', 'x-default'].filter(
    (lang) => !langs.includes(lang),
  );
  return missing.map((lang) => `${page.label} [hreflang] 缺少 ${lang}`);
}

export function checkRenderedPage(
  page: RenderedPage,
  rules: PageRules,
  values: RuleValues,
): RuleResult {
  const h2 = h2Problems(page, rules.maxH2Chars);
  return {
    failures: [
      ...h1Problems(page, rules),
      ...h2.failures,
      ...lengthProblems(page),
      ...separatorProblems(page),
      ...robotsProblems(page, rules, values),
      ...authorProblems(page, rules, values),
      ...langProblems(page, rules),
      ...canonicalProblems(page, rules),
      ...hreflangProblems(page, rules),
    ],
    warnings: h2.warnings,
  };
}
