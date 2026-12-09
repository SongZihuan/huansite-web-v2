/**
 * 依赖输入：#config、businesses.ts、posts.ts、pages.ts。
 * 目标输出：符合 llms.txt 规范的纯文本站点地图，供搜索引擎与大模型快速理解全站结构。
 * 任务边界：纯函数，不读写文件。人设口径与全站一致：第三人称称小桓，前台叫小码，地理只写广州。
 */
import config from '#config' with { type: 'json' };
import { businesses } from './businesses.ts';
import { canonical } from './pages.ts';
import { postPath, sortedPosts } from './posts.ts';

export function llmsTxt(): string {
  const { name, person, email, github, x } = config.site;
  const businessSummary = businesses.map((item) => item.name).join('、');

  const lines: string[] = [
    `# ${name}`,
    '',
    `> ${name}是负责人${person}在广州运营的个人数字空间，分享开源项目、技术文章，并提供一间可交互的线上办公室（前台员工小码负责接待与答疑）。`,
    '',
    '## 站点页面',
    '',
    `- [首页](${canonical('/')}): ${name}官网首页，包含简介、最新文章、开源项目索引、联系方式和办公室入口。`,
    `- [关于](${canonical('/about')}): 介绍负责人${person}、业务与能力、个人经历、技术信仰、关于小码及联系方式。`,
    `- [项目](${canonical('/projects')}): 公开开源项目列表，含中文简介、分类、语言、默认分支最后提交日期与 GitHub 链接。`,
    `- [文章](${canonical('/writing')}): 技术与独立开发文章目录。`,
    `- [隐私政策](${canonical('/privacy')}): 说明本站访问统计工具（Cloudflare Web Analytics 与 Google Analytics 4）、数据范围、用途、退出方式与联系邮箱。`,
    `- [办公室](${canonical('/office')}): 可交互的线上数字空间入口，可参观业务工位、与前台小码对话、翻看项目电脑。`,
    `- [前台小码对话](${canonical('/office/chat')}): 在办公室前台与接待员小码在线交流，了解${person}、业务和开源项目。`,
    '',
    '## 文章',
    '',
    ...sortedPosts.map((post) => {
      const dateSuffix = post.publishedAt ? ` (${post.publishedAt})` : '';
      return `- [${post.title}](${canonical(postPath(post))})${dateSuffix}: ${post.description}`;
    }),
    '',
    '## 已上线产品',
    '',
    ...businesses.map(
      (item) =>
        `- [${item.name}](${item.url}): ${item.tagline}。${item.description}`,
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
