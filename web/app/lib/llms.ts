/**
 * 依赖输入：site-identity.ts、businesses.ts、posts.ts、pages.ts、site-meta.ts（静态页标题与长描述）。
 * 目标输出：符合 llms.txt 规范的纯文本站点地图，供搜索引擎与大模型快速理解全站结构。
 *   页面清单与 sitemap.xml 同源（inSitemap 的静态页加全部文章），页面说明就是各页的长描述。
 * 任务边界：纯函数，不读写文件。人设口径与全站一致：开头写明法定名与对外称呼，其余用第三人称；
 *   角色、所在地与前台接待员都取自 site-identity。
 */
import { businesses } from './businesses.ts';
import { localizePathname } from './locale.ts';
import { identityFor, sortedPostsFor } from './locale-data.ts';
import { canonical } from './pages.ts';
import { postPath, postSeoTitle, sortedPosts } from './posts.ts';
import { clipDisplayWidth } from './seo-text.ts';
import { siteIdentity } from './site-identity.ts';
import { staticPages } from './site-meta.ts';
import { englishOfficePages, englishStaticPages } from './site-meta-en.ts';

function stripTrailingPeriod(value: string): string {
  return value.replace(/。+$/u, '');
}

/** 已上线产品说明：tagline 与 description 相同或 description 为空时只写一遍。 */
export function productLlmsSummary(
  tagline: string,
  description: string,
): string {
  const trimmedTagline = tagline.trim();
  const trimmedDescription = description.trim();
  if (
    trimmedDescription.length === 0 ||
    stripTrailingPeriod(trimmedTagline) ===
      stripTrailingPeriod(trimmedDescription)
  ) {
    return trimmedTagline;
  }
  return `${tagline}。${description}`;
}

export function llmsTxt(): string {
  const {
    name,
    person,
    legalName,
    role,
    location,
    receptionist,
    email,
    github,
    x,
  } = siteIdentity;
  const businessSummary = businesses.map((item) => item.name).join('、');

  const lines: string[] = [
    `# ${name}`,
    '',
    `> ${legalName}（也可以叫他「${person}」）是「${name}」的负责人，${role}。「${name}」是他在${location}运营的个人数字空间，分享开源项目、技术文章，并提供一间可交互的线上办公室（前台员工${receptionist}负责接待与答疑）。`,
    '',
    '## 站点页面',
    '',
    ...staticPages
      .filter((page) => page.inSitemap)
      .map(
        (page) =>
          `- [${page.title}](${canonical(page.path)}): ${page.description}`,
      ),
    '',
    '## 文章',
    '',
    ...sortedPosts.map((post) => {
      const dateSuffix = post.publishedAt ? ` (${post.publishedAt})` : '';
      return `- [${postSeoTitle(post)}](${canonical(postPath(post))})${dateSuffix}: ${post.metaDescription}`;
    }),
    '',
    '## English',
    '',
    `> English edition of ${identityFor('en').name}, the personal site of ${identityFor('en').legalName}. Core pages and articles that have an English version are listed below.`,
    '',
    ...englishStaticPages.map(
      (page) =>
        `- [${page.title}](${canonical(page.path)}): ${page.description}`,
    ),
    ...englishOfficePages
      .filter((page) => page.inSitemap)
      .map(
        (page) =>
          `- [${page.title}](${canonical(page.path)}): ${page.description}`,
      ),
    ...sortedPostsFor('en')
      .filter((post) => post.enAvailable === true)
      .map((post) => {
        const dateSuffix = post.publishedAt ? ` (${post.publishedAt})` : '';
        return `- [${postSeoTitle(post)}](${canonical(localizePathname(postPath(post), 'en'))})${dateSuffix}: ${clipDisplayWidth(post.metaDescription, 160)}`;
      }),
    '',
    '## 已上线产品',
    '',
    ...businesses.map(
      (item) =>
        `- [${item.name}](${item.url}): ${productLlmsSummary(item.tagline, item.description)}`,
    ),
    '',
    '## 联系与外链',
    '',
    `- GitHub: ${github}`,
    `- X: ${x}`,
    `- 邮箱: mailto:${email}`,
    `- 公众号与知乎: 搜索「${name}」（已上线产品：${businessSummary}）`,
    '',
  ];

  return lines.join('\n');
}
