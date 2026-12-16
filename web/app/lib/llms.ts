/**
 * 依赖输入：#config、businesses.ts、posts.ts、pages.ts、site-meta.ts（静态页标题与长描述）。
 * 目标输出：符合 llms.txt 规范的纯文本站点地图，供搜索引擎与大模型快速理解全站结构。
 *   页面清单与 sitemap.xml 同源（inSitemap 的静态页加全部文章），页面说明就是各页的长描述。
 * 任务边界：纯函数，不读写文件。人设口径与全站一致：开头写明法定名宋子桓与称呼小桓，其余用第三人称，
 *   前台叫小码，地理只写广州。
 */
import config from '#config' with { type: 'json' };
import { businesses } from './businesses.ts';
import { canonical } from './pages.ts';
import { postPath, postSeoTitle, sortedPosts } from './posts.ts';
import { staticPages } from './site-meta.ts';

export function llmsTxt(): string {
  const { name, person, legalName, email, github, x } = config.site;
  const businessSummary = businesses.map((item) => item.name).join('、');

  const lines: string[] = [
    `# ${name}`,
    '',
    `> ${legalName}（也可以叫他「${person}」）是「${name}」的负责人，独立开发者兼开源程序员。「${name}」是他在广州运营的个人数字空间，分享开源项目、技术文章，并提供一间可交互的线上办公室（前台员工小码负责接待与答疑）。`,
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
    '## 已上线产品',
    '',
    ...businesses.map(
      (item) =>
        `- [${item.name}](${item.url}): ${item.tagline}。${item.description}`,
    ),
    '- [小桓工具箱](https://tools.song-zh.com): 图片压缩、JSON 格式化等在浏览器本地完成的小工具，免登录。',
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
