/**
 * 依赖输入：#config、businesses.ts、catalog.ts、posts.ts、pages.ts。
 * 目标输出：符合 llms.txt 规范的纯文本站点地图，供搜索引擎与大模型快速理解全站结构。
 * 任务边界：纯函数，不读写文件。人设口径与全站一致：第三人称称小桓，前台叫小码，地理只写广州。
 */
import config from '#config' with { type: 'json' };
import { businesses } from './businesses.ts';
import { catalog } from './catalog.ts';
import { canonical } from './pages.ts';
import { postPath, posts } from './posts.ts';

export function llmsTxt(): string {
  const { name, person, email, github, x } = config.site;
  const businessSummary = businesses.map((item) => item.name).join('、');

  const lines: string[] = [
    `# ${name}`,
    '',
    `> ${name}是创始人${person}在广州运营的个人独立开发与技术内容站点。公开了 ${catalog.length} 个开源项目、${posts.length} 篇原创长文（CC BY 4.0）以及一间可交互的 3D 办公室（前台员工小码负责接待与答疑）。`,
    '',
    '## 站点页面',
    '',
    `- [首页](${canonical('/')}): ${name}官网首页，包含公司简介、最新长文、开源项目索引、联系方式和 3D 办公室入口。`,
    `- [关于我](${canonical('/about')}): 介绍创始人${person}的身份、技术经历、价值观与做事方法、前台员工小码及联系方式。`,
    `- [开源项目](${canonical('/projects')}): 共 ${catalog.length} 个公开开源项目列表，含中文简介、分类、语言、默认分支最后提交日期与 GitHub 链接。`,
    `- [长文列表](${canonical('/writing')}): 共 ${posts.length} 篇技术与独立开发长文目录，原创文章采用 CC BY 4.0。`,
    `- [3D 办公室](${canonical('/office')}): 可选的 3D 沉浸式数字空间入口，可参观业务工位、与前台小码对话、翻看项目电脑。`,
    `- [前台小码对话](${canonical('/office/chat')}): 在 3D 办公室前台与接待员小码在线交流，了解${person}、业务和开源项目。`,
    '',
    '## 长文',
    '',
    ...posts.map(
      (post) =>
        `- [${post.title}](${canonical(postPath(post))}): ${post.description}`,
    ),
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
