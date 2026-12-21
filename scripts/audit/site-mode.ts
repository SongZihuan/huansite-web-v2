/**
 * 依赖输入：构建产物里的文本（页面 HTML、sitemap、llms.txt、robots.txt），本次构建的站点地址
 *   （web/app/lib/site-url.ts 按 SITE_URL 解析）、默认地址（config/config.json 的 site.url）
 *   与该页应有的 robots 值。
 * 目标输出：按构建模式检查的失败文字：canonical、og:url、og:image、twitter:image 与 JSON-LD 的 @id
 *   都以本次站点地址开头；预览构建里不再出现默认地址；每页恰好一个 robots 且值符合预期。
 * 任务边界：纯函数，不读文件、不发请求。期望值由调用方从同一份解析模块传入。
 */

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function attrValues(html: string, pattern: RegExp): string[] {
  return [...html.matchAll(pattern)].map((match) => match[1] ?? '');
}

/** 页面里会对外给出本站绝对地址的位置。 */
function pageUrls(html: string): { key: string; value: string }[] {
  const found: { key: string; value: string }[] = [];
  for (const value of attrValues(
    html,
    /<link\s+rel="canonical"\s+href="([^"]*)"/g,
  )) {
    found.push({ key: 'canonical', value });
  }
  for (const key of ['og:url', 'og:image', 'twitter:image']) {
    const attr = key.startsWith('og:') ? 'property' : 'name';
    const pattern = new RegExp(
      `<meta\\s+${attr}="${escapeRegExp(key)}"\\s+content="([^"]*)"`,
      'g',
    );
    for (const value of attrValues(html, pattern)) found.push({ key, value });
  }
  for (const block of attrValues(
    html,
    /<script\s+type="application\/ld\+json">([\s\S]*?)<\/script>/g,
  )) {
    for (const value of attrValues(block, /"@id":"([^"]*)"/g)) {
      found.push({ key: 'JSON-LD @id', value });
    }
  }
  return found;
}

/** canonical、og:url、og:image、twitter:image 与 JSON-LD 的 @id 都要以本次站点地址开头。 */
export function siteUrlProblems(
  label: string,
  html: string,
  siteUrl: string,
): string[] {
  return pageUrls(html)
    .filter(({ value }) => !value.startsWith(`${siteUrl}/`))
    .map(
      ({ key, value }) => `${label} ${key} 是 ${value}，应以 ${siteUrl}/ 开头`,
    );
}

/** 预览构建（站点地址不是默认地址）里，产物文本不能再出现默认地址。 */
export function defaultUrlLeakProblems(
  label: string,
  text: string,
  siteUrl: string,
  defaultUrl: string,
): string[] {
  if (siteUrl === defaultUrl) return [];
  // 后面紧跟主机名字符或端口的不算（例如 https://song-zh.com.example）。
  const pattern = new RegExp(`${escapeRegExp(defaultUrl)}(?![\\w.:-])`);
  return pattern.test(text) ? [`${label} 仍含默认地址 ${defaultUrl}`] : [];
}

/** 每页恰好一个 robots meta，且值等于预期。 */
export function robotsMetaProblems(
  label: string,
  html: string,
  expected: string,
): string[] {
  const values = attrValues(html, /<meta\s+name="robots"\s+content="([^"]*)"/g);
  if (values.length !== 1 || values[0] !== expected) {
    return [
      `${label} robots 是 ${values.join('、') || '空'}，应恰好一个「${expected}」`,
    ];
  }
  return [];
}
