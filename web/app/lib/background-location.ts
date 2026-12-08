/**
 * 依赖输入：#background（web/data/background.json；Vite 打包期由插件裁剪为仅含所在地行）。
 * 目标输出：首页一览表使用的所在地文本（默认「广州」）。
 * 任务边界：只提取所在地，避免首页引入整份背景资料全文。
 */
import data from '#background' with { type: 'json' };

function extractSiteLocation(markdown: string): string {
  let inIdentity = false;
  for (const rawLine of markdown.split('\n')) {
    const line = rawLine.trim();
    const heading = /^##\s+([A-Z])\./.exec(line);
    if (heading?.[1]) {
      inIdentity = heading[1] === 'A';
      continue;
    }
    if (inIdentity && line.startsWith('- ')) {
      const match = /^在(.+?)[。.]?$/.exec(line.slice(2).trim());
      if (match?.[1]) return match[1].trim();
    }
  }
  return '广州';
}

export const siteLocation: string = extractSiteLocation(data.text);
